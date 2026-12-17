# gestao-alunos — Turmas

Aplicação web para organizar turmas e acompanhar avaliações de alunos. Os dados ficam no armazenamento local do navegador e, quando autorizado, são sincronizados com a pasta privada do app no Google Drive.

## Usar no iPhone

Abra o endereço publicado no Safari, toque em **Compartilhar** e escolha **Adicionar à Tela de Início**. O app abre em modo independente e mantém uma versão de leitura disponível quando estiver offline. Use a mesma conta Google autorizada em cada dispositivo para carregar as turmas e avaliações. Se o Drive estiver indisponível, o app continua funcionando com o armazenamento local e sincroniza as alterações quando a conexão voltar.

## Sincronização com o Google Drive

Os dados são gravados automaticamente na pasta privada **Gestão de Alunos - Dados**. O serviço de sincronização executa apenas na conta Google autorizada e mantém o localStorage como cache offline.

## Executar localmente

Sirva a pasta por HTTP, por exemplo com python3 -m http.server 8000, e acesse http://localhost:8000. Um servidor é necessário para testar o service worker.

## Publicação

O workflow .github/workflows/pages.yml publica automaticamente a raiz do repositório no GitHub Pages a cada atualização da branch main.
