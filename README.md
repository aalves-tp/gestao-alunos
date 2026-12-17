# gestao-alunos — Turmas

Aplicação web para organizar turmas e acompanhar avaliações de alunos. Os dados
ficam no armazenamento local do navegador e não são enviados a um servidor.

## Usar no iPhone

Abra o endereço publicado no Safari, toque em **Compartilhar** e escolha
**Adicionar à Tela de Início**. O app abre em modo independente e mantém uma
versão de leitura disponível quando estiver offline. Os dados continuam apenas
neste dispositivo e não são sincronizados entre aparelhos.

## Executar localmente

Sirva a pasta por HTTP, por exemplo com `python3 -m http.server 8000`, e acesse
`http://localhost:8000`. Um servidor é necessário para testar o service worker.

## Publicação

O workflow `.github/workflows/pages.yml` publica automaticamente a raiz do
repositório no GitHub Pages a cada atualização da branch `main`.
