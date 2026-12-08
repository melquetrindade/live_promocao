"""
Worker que processa os disparos de resumos por Direct do Instagram.

O painel (Next.js) cria um registro em `disparo_resumo` (status NA_FILA) com um
`envio_resumo` PENDENTE por pedido. Este processo usa o Instagram num navegador
(Playwright) conectado ao Chrome do abrir_chrome.bat, pega o disparo e envia uma mensagem por
pedido, gravando o resultado de cada um assim que ele acontece.

Rode UMA instância só, em um terminal separado do `npm run dev`:

    worker\\.venv\\Scripts\\python worker\\worker.py

Lê DATABASE_URL do ambiente ou do arquivo .env na raiz do projeto.
"""

from __future__ import annotations

import logging
import os
import random
import signal
import sys
import time
from contextlib import contextmanager
from pathlib import Path
from urllib.parse import parse_qsl, urlencode, urlsplit, urlunsplit

import psycopg
from dotenv import load_dotenv
from psycopg.rows import dict_row

from instagram_browser import (
    MAX_DELAY_BETWEEN_MESSAGES,
    MIN_DELAY_BETWEEN_MESSAGES,
    ChromeNaoEncontrado,
    ContaLimitada,
    EnvioFalhou,
    InstagramDeslogado,
    ItemResumo,
    NavegadorFechado,
    NavegadorInstagram,
    PedidoResumo,
    UsuarioNaoEncontrado,
    formatar_resumo,
)

ROOT_DIR = Path(__file__).resolve().parent.parent
load_dotenv(ROOT_DIR / ".env")

log = logging.getLogger("worker")

POLL_INTERVAL_SECONDS = 5
MAX_ERROR_LENGTH = 500
STATUS_QUE_RECEBEM_RESUMO = ("PENDENTE", "DESPACHADO")

# Parâmetros que só o Prisma entende e que o libpq (psycopg) rejeita.
PRISMA_ONLY_PARAMS = {
    "schema",
    "connection_limit",
    "pool_timeout",
    "pgbouncer",
    "statement_cache_size",
    "socket_timeout",
    "uselibpqcompat",
}


def database_url() -> str:
    url = os.environ.get("DATABASE_URL")
    if not url:
        sys.exit("DATABASE_URL não definida (nem no ambiente nem no .env).")
    parts = urlsplit(url)
    query = [(k, v) for k, v in parse_qsl(parts.query) if k not in PRISMA_ONLY_PARAMS]
    return urlunsplit(parts._replace(query=urlencode(query)))


DATABASE_URL = database_url()


@contextmanager
def conectar():
    # Uma conexão curta por operação: entre um envio e outro há 1–1,5 minuto de
    # pausa, e conexões ociosas (Neon/pooler) costumam ser derrubadas nesse tempo.
    with psycopg.connect(DATABASE_URL, row_factory=dict_row) as conn:
        yield conn


def resumir_erro(erro: BaseException | str) -> str:
    texto = str(erro).strip() or erro.__class__.__name__
    return texto[:MAX_ERROR_LENGTH]


# --------------------------------------------------------------------------- #
# Fila
# --------------------------------------------------------------------------- #
def recuperar_disparos_orfaos() -> None:
    """Disparos EM_ANDAMENTO ao iniciar são de um worker que morreu no meio."""
    with conectar() as conn:
        orfaos = conn.execute(
            """
            UPDATE disparo_resumo
               SET status = 'INTERROMPIDO',
                   erro = 'O worker foi encerrado durante o envio.',
                   finalizado_em = now()
             WHERE status = 'EM_ANDAMENTO'
         RETURNING id
            """
        ).fetchall()
        for disparo in orfaos:
            marcar_restantes_nao_enviados(conn, disparo["id"], "não enviado (worker encerrado)")
    if orfaos:
        log.warning("Disparos interrompidos recuperados: %s", [d["id"] for d in orfaos])


def pegar_proximo_disparo() -> dict | None:
    with conectar() as conn:
        return conn.execute(
            """
            UPDATE disparo_resumo AS d
               SET status = 'EM_ANDAMENTO', iniciado_em = now()
              FROM live l
              JOIN empresa e ON e.id = l.empresa_id
             WHERE l.id = d.live_id
               AND d.id = (
                   SELECT id FROM disparo_resumo
                    WHERE status = 'NA_FILA'
                    ORDER BY criado_em
                    LIMIT 1
                    FOR UPDATE SKIP LOCKED
               )
         RETURNING d.id, d.live_id, l.nome AS live_nome, e.nome AS nome_loja
            """
        ).fetchone()


def finalizar_disparo(disparo_id: int, status: str, erro: str | None = None) -> None:
    with conectar() as conn:
        conn.execute(
            """
            UPDATE disparo_resumo
               SET status = %s, erro = %s, finalizado_em = now()
             WHERE id = %s
            """,
            (status, erro, disparo_id),
        )
        if status != "CONCLUIDO":
            motivo = (
                "não enviado (Instagram deslogado)"
                if status == "SESSAO_EXPIRADA"
                else "não enviado (envio interrompido)"
            )
            marcar_restantes_nao_enviados(conn, disparo_id, motivo)


def marcar_restantes_nao_enviados(conn: psycopg.Connection, disparo_id: int, motivo: str) -> None:
    conn.execute(
        """
        UPDATE envio_resumo SET status = 'NAO_ENVIADO', erro = %s
         WHERE disparo_id = %s AND status = 'PENDENTE'
        """,
        (motivo, disparo_id),
    )


def proximo_envio(disparo_id: int) -> dict | None:
    with conectar() as conn:
        return conn.execute(
            """
            SELECT er.id, er.pedido_id
              FROM envio_resumo er
             WHERE er.disparo_id = %s AND er.status = 'PENDENTE'
             ORDER BY er.id
             LIMIT 1
            """,
            (disparo_id,),
        ).fetchone()


def carregar_pedido(pedido_id: int) -> tuple[PedidoResumo | None, str | None]:
    """Devolve o pedido pronto para envio, ou o motivo para não enviar."""
    with conectar() as conn:
        pedido = conn.execute(
            """
            SELECT p.id, p.status, p.total, c.id AS cliente_id, c.instagram
              FROM pedido p
              JOIN cliente c ON c.id = p.cliente_id
             WHERE p.id = %s
            """,
            (pedido_id,),
        ).fetchone()
        if pedido is None:
            return None, "pedido não existe mais"
        if pedido["status"] not in STATUS_QUE_RECEBEM_RESUMO:
            return None, f"pedido está {pedido['status']}"

        ja_enviado = conn.execute(
            "SELECT 1 FROM envio_resumo WHERE pedido_id = %s AND status = 'ENVIADO' LIMIT 1",
            (pedido_id,),
        ).fetchone()
        if ja_enviado:
            return None, "cliente já recebeu este resumo"

        itens = conn.execute(
            """
            SELECT pr.nome, ip.quantidade, ip.preco_unitario
              FROM item_pedido ip
              JOIN live_produto lp ON lp.id = ip.live_produto_id
              JOIN produto pr ON pr.id = lp.produto_id
             WHERE ip.pedido_id = %s
             ORDER BY ip.id
            """,
            (pedido_id,),
        ).fetchall()
        if not itens:
            return None, "pedido sem itens"

    return (
        PedidoResumo(
            pedido_id=pedido["id"],
            cliente_id=pedido["cliente_id"],
            instagram=pedido["instagram"],
            total=pedido["total"],
            itens=[ItemResumo(i["nome"], i["quantidade"], i["preco_unitario"]) for i in itens],
        ),
        None,
    )


def registrar_falha(envio_id: int, status: str, erro: str | None) -> None:
    """status: FALHOU ou NAO_ENVIADO."""
    with conectar() as conn:
        conn.execute(
            "UPDATE envio_resumo SET status = %s, erro = %s WHERE id = %s",
            (status, erro, envio_id),
        )


def registrar_sucesso(envio_id: int, cliente_id: int, ig_user_id: str | None) -> None:
    with conectar() as conn, conn.transaction():
        conn.execute(
            "UPDATE envio_resumo SET status = 'ENVIADO', erro = NULL, enviado_em = now() WHERE id = %s",
            (envio_id,),
        )
        if ig_user_id:
            conn.execute(
                "UPDATE cliente SET ig_user_id = %s WHERE id = %s AND ig_user_id IS DISTINCT FROM %s",
                (ig_user_id, cliente_id, ig_user_id),
            )


# --------------------------------------------------------------------------- #
# Processamento
# --------------------------------------------------------------------------- #
def processar_disparo(nav: NavegadorInstagram, disparo: dict) -> None:
    disparo_id = disparo["id"]
    log.info("Disparo %s: live '%s' (%s)", disparo_id, disparo["live_nome"], disparo["nome_loja"])

    enviou_algum = False
    envio: dict | None = None
    try:
        while (envio := proximo_envio(disparo_id)) is not None:
            pedido, motivo = carregar_pedido(envio["pedido_id"])
            if pedido is None:
                registrar_falha(envio["id"], "NAO_ENVIADO", motivo)
                log.info("Pedido %s pulado: %s", envio["pedido_id"], motivo)
                continue

            # Pausa antes de cada mensagem, exceto a primeira.
            if enviou_algum:
                time.sleep(random.uniform(MIN_DELAY_BETWEEN_MESSAGES, MAX_DELAY_BETWEEN_MESSAGES))
            enviou_algum = True

            try:
                ig_user_id = nav.enviar_direct(
                    pedido.username, formatar_resumo(pedido, disparo["nome_loja"])
                )
            except (UsuarioNaoEncontrado, EnvioFalhou) as e:
                registrar_falha(envio["id"], "FALHOU", resumir_erro(e))
                caminho = nav.salvar_print(pedido.username)
                log.warning("%s: %s%s", pedido.instagram, e, f" (print: {caminho})" if caminho else "")
                continue

            registrar_sucesso(envio["id"], pedido.cliente_id, ig_user_id)
            log.info("Enviado para %s (pedido %s)", pedido.instagram, pedido.pedido_id)

    except ContaLimitada as e:
        log.error("Disparo %s interrompido: %s", disparo_id, e)
        nav.salvar_print("conta_limitada")
        if envio is not None:
            registrar_falha(envio["id"], "FALHOU", resumir_erro(e))
        finalizar_disparo(disparo_id, "INTERROMPIDO", resumir_erro(e))
        return
    except InstagramDeslogado as e:
        log.error("Disparo %s: %s", disparo_id, e)
        if envio is not None:
            registrar_falha(envio["id"], "FALHOU", resumir_erro(e))
        finalizar_disparo(
            disparo_id,
            "SESSAO_EXPIRADA",
            "O Instagram saiu da conta. Faça login de novo na janela do navegador e envie novamente.",
        )
        return
    except NavegadorFechado:
        log.error("Disparo %s interrompido: o navegador foi fechado.", disparo_id)
        if envio is not None:
            registrar_falha(envio["id"], "NAO_ENVIADO", "não enviado (navegador fechado)")
        finalizar_disparo(
            disparo_id,
            "INTERROMPIDO",
            "A janela do navegador foi fechada durante o envio.",
        )
        return
    except BaseException:
        # Ctrl+C, erro de banco etc.: não deixa o disparo preso em EM_ANDAMENTO.
        try:
            finalizar_disparo(disparo_id, "INTERROMPIDO", "O worker foi encerrado durante o envio.")
        except Exception:
            log.exception("Não foi possível marcar o disparo %s como interrompido", disparo_id)
        raise

    finalizar_disparo(disparo_id, "CONCLUIDO")
    log.info("Disparo %s concluído.", disparo_id)


def main() -> None:
    logging.basicConfig(level=logging.INFO, format="%(asctime)s %(levelname)s %(name)s: %(message)s")
    # Encerramento do terminal vira KeyboardInterrupt, como o Ctrl+C.
    signal.signal(signal.SIGTERM, signal.default_int_handler)

    while True:
        try:
            recuperar_disparos_orfaos()
            break
        except psycopg.OperationalError as e:
            log.error("Sem conexão com o banco (%s). Tentando de novo em 15 s...", resumir_erro(e))
            time.sleep(POLL_INTERVAL_SECONDS * 3)

    nav = NavegadorInstagram()
    avisou_sem_chrome = False

    try:
        while True:
            # Conecta ao Chrome e espera o login antes de pegar qualquer disparo:
            # enquanto isso, os disparos ficam NA_FILA no painel.
            try:
                nav.garantir_login()
                avisou_sem_chrome = False
            except (ChromeNaoEncontrado, NavegadorFechado) as e:
                if not avisou_sem_chrome:
                    log.warning("%s Aguardando...", e)
                    avisou_sem_chrome = True
                nav.fechar()
                time.sleep(POLL_INTERVAL_SECONDS)
                continue

            try:
                disparo = pegar_proximo_disparo()
            except psycopg.OperationalError:
                log.exception("Falha ao consultar o banco; tentando de novo.")
                time.sleep(POLL_INTERVAL_SECONDS * 3)
                continue

            if disparo is None:
                time.sleep(POLL_INTERVAL_SECONDS)
                continue

            try:
                processar_disparo(nav, disparo)
            except Exception:
                # O disparo já foi marcado como INTERROMPIDO; segue para o próximo.
                log.exception("Falha inesperada no disparo %s.", disparo["id"])
                time.sleep(POLL_INTERVAL_SECONDS * 3)
    finally:
        nav.fechar()


if __name__ == "__main__":
    try:
        main()
    except KeyboardInterrupt:
        log.info("Worker encerrado.")
