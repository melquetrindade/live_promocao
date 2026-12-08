# Worker de resumos por Direct do Instagram

Envia o resumo de cada pedido (status `PENDENTE` ou `DESPACHADO`) quando um
administrador clica em **Enviar resumos no Direct** numa live fechada. O envio
é feito pelo Playwright no Chrome que você abriu e onde fez login:
abre o perfil do cliente, clica em "Enviar mensagem", digita e envia.

## Instalação (uma vez)

```powershell
python -m venv worker\.venv
worker\.venv\Scripts\python -m pip install -r worker\requirements.txt
npx prisma migrate deploy
```

O worker só precisa do `DATABASE_URL` do `.env` da raiz (o mesmo do Next).

## Uso

1. **Abra o Chrome pelo atalho:** dê dois cliques em `worker\abrir_chrome.bat`
   (ou rode-o no terminal). Abre um Chrome separado do seu de sempre, já no
   Instagram, com uma porta de controle (9222) acessível só deste computador.
2. **Entre no Instagram** nessa janela com a conta da loja (só na primeira vez:
   o login fica salvo em `%LOCALAPPDATA%\live_promocao_chrome`).
3. **Rode o worker** num terminal separado do `npm run dev` (uma instância só):

   ```powershell
   worker\.venv\Scripts\python worker\worker.py
   ```

   Ele se conecta ao Chrome, abre uma aba própria e fica aguardando disparos.
   Se o Chrome não estiver aberto, ele avisa e espera.
4. No painel, feche a live e clique em **Enviar resumos no Direct**.

Use essa janela do Chrome só para os envios e feche-a quando terminar:
enquanto ela está aberta, qualquer programa deste computador pode controlá-la.
Fechar a janela no meio interrompe o envio.

## Comportamento

- Pausa de 60 a 90 segundos entre mensagens; a digitação é caractere por caractere.
- Se o Instagram mostrar aviso de bloqueio ("Tente novamente mais tarde"), o
  envio para e os restantes ficam como "não enviado".
- Se a conta sair do Instagram, faça login de novo na janela e clique em enviar
  de novo no painel: quem já recebeu não recebe outra vez.
- Cada falha gera um print em `worker/erros/` para você ver o que aconteceu.
- Quando o Instagram informa o id do perfil ao carregar a página, ele é salvo
  em `cliente.ig_user_id`.
