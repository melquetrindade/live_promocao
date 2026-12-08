"""
Envio de Direct no Instagram pelo navegador (Playwright), simulando uma pessoa.

Este módulo só conversa com o navegador. Quem lê/grava no banco é o worker.py.

O worker NÃO abre navegador próprio: ele se conecta ao Chrome que você abriu
pelo worker/abrir_chrome.bat (porta de controle 9222) e onde você já entrou no
Instagram. Ele abre uma aba própria para os envios e nunca fecha o seu Chrome.
"""

from __future__ import annotations

import logging
import os
import random
import re
import time
from dataclasses import dataclass, field
from datetime import datetime
from decimal import Decimal
from pathlib import Path

from playwright.sync_api import (
    Browser,
    BrowserContext,
    Error as PlaywrightError,
    Locator,
    Page,
    Playwright,
    Response,
    TimeoutError as PWTimeout,
    sync_playwright,
)

log = logging.getLogger("instagram_browser")

WORKER_DIR = Path(__file__).resolve().parent
ERROS_DIR = WORKER_DIR / "erros"   # prints das falhas

INSTAGRAM_URL = "https://www.instagram.com/"
CHROME_CDP_URL = os.environ.get("CHROME_CDP_URL", "http://127.0.0.1:9222")

# Pausa entre um cliente e outro (segundos).
MIN_DELAY_BETWEEN_MESSAGES = 60
MAX_DELAY_BETWEEN_MESSAGES = 90

# Textos em português e inglês (o Instagram muda conforme o idioma da conta).
BOTAO_MENSAGEM = re.compile(r"^(Enviar mensagem|Mensagem|Message)$", re.I)
BOTAO_OPCOES = re.compile(r"^(Opções|Options)$", re.I)
BOTAO_AGORA_NAO = re.compile(r"^(Agora não|Not Now)$", re.I)
PERFIL_INEXISTENTE = re.compile(
    r"(Esta página não está disponível|Sorry, this page isn't available)", re.I
)
CONTA_LIMITADA = re.compile(
    r"(Tente novamente mais tarde|Try Again Later|Ação bloqueada|Action Blocked|"
    r"Restringimos determinadas atividades|We restrict certain activity)",
    re.I,
)

# Marca a caixa de texto (contenteditable) cuja janela de chat aponta para o
# perfil do cliente. Devolve "ok", "outra" (só há chat de outra pessoa) ou "nenhuma".
_JS_MARCAR_CAIXA = """
(username) => {
  document.querySelectorAll('[data-worker-alvo]').forEach(e => e.removeAttribute('data-worker-alvo'));
  const caixas = [...document.querySelectorAll('[role="textbox"][contenteditable="true"]')]
    .filter(e => e.offsetParent !== null);
  if (caixas.length === 0) return "nenhuma";
  for (const caixa of caixas) {
    for (let el = caixa.parentElement; el && el !== document.body; el = el.parentElement) {
      const perfil = [...el.querySelectorAll('a[href]')]
        .map(a => a.getAttribute('href').toLowerCase())
        .find(h => /^\\/[a-z0-9._]+\\/$/.test(h) && h !== '/reels/' && h !== '/explore/');
      if (!perfil) continue;
      if (perfil === '/' + username + '/') {
        caixa.setAttribute('data-worker-alvo', '1');
        return "ok";
      }
      break;  // o primeiro perfil acima desta caixa é de outra pessoa
    }
  }
  return "outra";
}
"""


# --------------------------------------------------------------------------- #
# Dados de um pedido, montados pelo worker a partir das tabelas
# --------------------------------------------------------------------------- #
@dataclass
class ItemResumo:
    nome: str
    quantidade: int
    preco_unitario: Decimal


@dataclass
class PedidoResumo:
    pedido_id: int
    cliente_id: int
    instagram: str                     # como está no banco: "@usuario"
    total: Decimal
    itens: list[ItemResumo] = field(default_factory=list)

    @property
    def username(self) -> str:
        return self.instagram.strip().lstrip("@")


def brl(valor: Decimal) -> str:
    return f"R$ {valor:,.2f}".replace(",", "X").replace(".", ",").replace("X", ".")


def formatar_resumo(pedido: PedidoResumo, nome_loja: str) -> str:
    linhas = [
        f"Oi @{pedido.username}! Aqui está o resumo do seu pedido na live da {nome_loja} 🛍️",
        "",
    ]
    for item in pedido.itens:
        subtotal = item.quantidade * item.preco_unitario
        linhas.append(f"• {item.quantidade}x {item.nome} — {brl(subtotal)}")
    linhas += ["", f"Total: {brl(pedido.total)}"]
    return "\n".join(linhas)


# --------------------------------------------------------------------------- #
# Erros
# --------------------------------------------------------------------------- #
class InstagramDeslogado(Exception):
    """A conta saiu do Instagram: é preciso entrar de novo na janela do navegador."""


class ContaLimitada(Exception):
    """O Instagram bloqueou/limitou a ação: insistir aumenta o risco de bloqueio."""


class NavegadorFechado(Exception):
    """A janela do navegador foi fechada durante o envio."""


class UsuarioNaoEncontrado(Exception):
    """O @ do cliente não existe."""


class EnvioFalhou(Exception):
    """Falha só deste cliente (perfil privado, mensagens bloqueadas, layout mudou...)."""


def pausa(min_s: float = 1.0, max_s: float = 3.0) -> None:
    time.sleep(random.uniform(min_s, max_s))


def _foi_fechado(erro: PlaywrightError) -> bool:
    return "closed" in str(erro).lower()


# --------------------------------------------------------------------------- #
# Navegador
# --------------------------------------------------------------------------- #
class ChromeNaoEncontrado(Exception):
    """Não há Chrome aberto pelo abrir_chrome.bat (porta 9222)."""


class NavegadorInstagram:
    def __init__(self) -> None:
        self._playwright: Playwright | None = None
        self._browser: Browser | None = None
        self._ctx: BrowserContext | None = None
        self._page: Page | None = None

    # ----- ciclo de vida -------------------------------------------------- #
    def conectar(self) -> None:
        """Conecta ao Chrome do abrir_chrome.bat e abre uma aba própria do worker."""
        if self._playwright is None:
            self._playwright = sync_playwright().start()
        try:
            self._browser = self._playwright.chromium.connect_over_cdp(
                CHROME_CDP_URL, timeout=5000
            )
        except PlaywrightError as e:
            self._browser = None
            raise ChromeNaoEncontrado(
                f"Nenhum Chrome com porta de controle em {CHROME_CDP_URL}. "
                "Abra o Chrome pelo worker\\abrir_chrome.bat."
            ) from e

        if not self._browser.contexts:
            raise ChromeNaoEncontrado("O Chrome conectado não tem nenhuma janela aberta.")
        self._ctx = self._browser.contexts[0]   # o perfil onde você fez login
        self._page = self._ctx.new_page()
        self._page.goto(INSTAGRAM_URL, wait_until="domcontentloaded")
        log.info("Conectado ao Chrome em %s.", CHROME_CDP_URL)

    def aberto(self) -> bool:
        return (
            self._browser is not None
            and self._browser.is_connected()
            and self._page is not None
            and not self._page.is_closed()
        )

    def fechar(self) -> None:
        """Fecha só a aba do worker e desconecta; o seu Chrome continua aberto."""
        for acao in (
            lambda: self._page and not self._page.is_closed() and self._page.close(),
            lambda: self._playwright and self._playwright.stop(),
        ):
            try:
                acao()
            except Exception:
                pass
        self._browser = self._ctx = self._page = None
        self._playwright = None

    @property
    def page(self) -> Page:
        if not self.aberto():
            raise NavegadorFechado("A janela do Chrome (ou a aba do worker) foi fechada.")
        assert self._page is not None
        return self._page

    # ----- login ---------------------------------------------------------- #
    def logado(self) -> bool:
        if not self.aberto() or self._ctx is None:
            return False
        try:
            cookies = self._ctx.cookies(INSTAGRAM_URL)
        except PlaywrightError:
            return False
        return any(c["name"] == "sessionid" and c["value"] for c in cookies)

    def garantir_login(self) -> None:
        """
        Conecta ao Chrome se preciso e espera até a conta estar logada.
        Lança ChromeNaoEncontrado se o Chrome do abrir_chrome.bat não estiver aberto.
        """
        if not self.aberto():
            self.fechar()
            self.conectar()

        if self.logado():
            return

        log.warning("Entre no Instagram na janela do Chrome. Aguardando o login...")
        while not self.logado():
            if not self.aberto():
                raise NavegadorFechado("O Chrome foi fechado antes do login.")
            time.sleep(3)

        log.info("Login detectado. Iniciando a automação.")
        pausa(3, 5)
        self.page.goto(INSTAGRAM_URL, wait_until="domcontentloaded")
        self._fechar_popups()

    # ----- envio ---------------------------------------------------------- #
    def enviar_direct(self, username: str, texto: str) -> str | None:
        """
        Envia a mensagem e devolve o ig_user_id do cliente, quando o Instagram
        o expõe ao carregar o perfil (senão, None).
        """
        page = self.page
        respostas_perfil: list[Response] = []

        def guardar_resposta(resposta: Response) -> None:
            # Só guarda: ler o corpo dentro do callback pode travar o Playwright.
            if "web_profile_info" in resposta.url:
                respostas_perfil.append(resposta)

        page.on("response", guardar_resposta)
        try:
            self._abrir_conversa(page, username)
            ig_user_id = self._ig_user_id(respostas_perfil, username)
            self._digitar_e_enviar(page, username, texto)
            return ig_user_id
        except PWTimeout as e:
            self._verificar_bloqueio(page)
            raise EnvioFalhou(
                "botão ou caixa de mensagem não encontrados "
                "(perfil privado, mensagens bloqueadas ou layout mudou)"
            ) from e
        except PlaywrightError as e:
            if _foi_fechado(e) or not self.aberto():
                raise NavegadorFechado("A janela do navegador foi fechada.") from e
            raise EnvioFalhou(str(e).splitlines()[0]) from e
        finally:
            if self.aberto():
                page.remove_listener("response", guardar_resposta)

    def salvar_print(self, username: str) -> Path | None:
        if not self.aberto():
            return None
        ERROS_DIR.mkdir(parents=True, exist_ok=True)
        caminho = ERROS_DIR / f"{datetime.now():%Y%m%d_%H%M%S}_{username}.png"
        try:
            self.page.screenshot(path=str(caminho))
            return caminho
        except PlaywrightError:
            return None

    # ----- etapas internas ------------------------------------------------ #
    def _abrir_conversa(self, page: Page, username: str) -> None:
        page.goto(f"{INSTAGRAM_URL}{username}/", wait_until="domcontentloaded")
        pausa(2, 4)

        if "accounts/login" in page.url:
            raise InstagramDeslogado("O Instagram saiu da conta.")
        self._fechar_popups()

        botao = page.get_by_role("button", name=BOTAO_MENSAGEM).or_(
            page.get_by_role("link", name=BOTAO_MENSAGEM)
        )
        inexistente = page.get_by_text(PERFIL_INEXISTENTE)

        try:
            botao.or_(inexistente).first.wait_for(timeout=15000)
        except PWTimeout:
            # Alguns perfis escondem "Enviar mensagem" no menu "Opções" (⋯).
            self._verificar_bloqueio(page)
            page.get_by_role("button", name=BOTAO_OPCOES).first.click(timeout=5000)
            pausa(1, 2)
            page.get_by_role("button", name=BOTAO_MENSAGEM).first.click(timeout=5000)
        else:
            if inexistente.count() > 0:
                raise UsuarioNaoEncontrado("usuário não encontrado no Instagram")
            botao.first.click(timeout=15000)

        pausa(2, 4)
        self._fechar_popups()

    def _caixa_da_conversa(self, page: Page, username: str) -> Locator:
        """
        Acha a caixa de texto da conversa com ESTE cliente.

        A caixa do Instagram não tem nome acessível (só aria-placeholder
        "Mensagem..."), e pode haver outra janelinha de chat aberta. Por isso,
        para cada caixa, sobe na árvore até o primeiro link de perfil
        ("/usuario/"): a janela do chat aponta para o perfil do destinatário.
        A caixa certa é marcada com data-worker-alvo; se nenhuma for do cliente,
        falha em vez de arriscar mandar para outra pessoa.
        """
        prazo = time.monotonic() + 15
        while time.monotonic() < prazo:
            achou = page.evaluate(_JS_MARCAR_CAIXA, username.lower())
            if achou == "ok":
                return page.locator("[data-worker-alvo]").first
            pausa(0.8, 1.2)
        if achou == "outra":
            raise EnvioFalhou("a conversa aberta não é deste cliente; nada foi enviado")
        raise PWTimeout("caixa de mensagem não encontrada")

    def _digitar_e_enviar(self, page: Page, username: str, texto: str) -> None:
        caixa = self._caixa_da_conversa(page, username)
        caixa.click(timeout=15000)
        pausa(0.5, 1.5)

        # Digita caractere por caractere; quebra de linha vira Shift+Enter (Enter envia).
        for i, linha in enumerate(texto.split("\n")):
            if i > 0:
                page.keyboard.press("Shift+Enter")
            page.keyboard.type(linha, delay=random.randint(30, 90))

        pausa(0.5, 1.5)
        page.keyboard.press("Enter")

        # Confirma que a mensagem saiu: a caixa de texto esvazia depois do envio.
        prazo = time.monotonic() + 10
        while time.monotonic() < prazo:
            pausa(0.5, 1)
            self._verificar_bloqueio(page)
            if not caixa.inner_text(timeout=5000).strip():
                pausa(1.5, 2.5)  # dá tempo da mensagem sair antes de navegar
                return
        raise EnvioFalhou("a mensagem foi digitada, mas não saiu da caixa de texto")

    def _verificar_bloqueio(self, page: Page) -> None:
        aviso = page.get_by_text(CONTA_LIMITADA)
        if aviso.count() > 0:
            raise ContaLimitada(f"Instagram limitou a conta: {aviso.first.inner_text()[:200]}")

    def _fechar_popups(self) -> None:
        """Fecha o popup 'Ativar notificações?' (e similares) se aparecer."""
        try:
            self.page.get_by_role("button", name=BOTAO_AGORA_NAO).first.click(timeout=3000)
        except PWTimeout:
            pass

    @staticmethod
    def _ig_user_id(respostas: list[Response], username: str) -> str | None:
        alvo = f"username={username.lower()}"
        for resposta in respostas:
            if alvo not in resposta.url.lower():
                continue
            try:
                return str(resposta.json()["data"]["user"]["id"])
            except Exception:
                continue
        return None
