# Fernanda Nails — site de agendamento mobile-first

Site responsivo para manicure e pedicure, com horários de 1 hora das 09:00 às 18:00, painel administrativo, Supabase (PostgreSQL) e encaminhamento ao WhatsApp.

## O que já está preparado
- Visual adaptado primeiro para celular.
- Serviços de manicure e pedicure.
- Tabela de horários: verde = livre; vermelho = ocupado/bloqueado.
- Grade automática de 09:00 até 17:00 (último atendimento termina às 18:00).
- Agendamento gravado no banco.
- Proteção contra duas pessoas reservarem o mesmo horário.
- Painel protegido por login Supabase para a Fernanda.
- Painel lista agendamentos, confirma/cancela e bloqueia horários.
- Configuração dos dias de atendimento da semana.
- WhatsApp abre com a mensagem pronta depois de salvar o pedido.

## 1. Criar o banco de dados
1. Entre em https://supabase.com e crie um projeto.
2. Abra **SQL Editor** > **New query**.
3. Copie todo o conteúdo de `supabase-schema.sql`, cole e clique em **Run**.
4. Em **Authentication** > **Users**, crie o usuário da Fernanda com e-mail e senha. Não habilite cadastro público de usuários.

## 2. Configurar o site
1. Copie `config.example.js` e renomeie a cópia para `config.js`.
2. No Supabase, abra **Project Settings** > **API**.
3. Copie a **Project URL** e a chave **anon/public** para `supabaseUrl` e `supabaseAnonKey`.
4. No campo `whatsapp`, coloque o número da Fernanda com código do país e DDD, somente números. Exemplo fictício: `5551999999999`.
5. Salve.

> Nunca coloque a chave `service_role` no site. Use somente a chave anon/public.

## 3. Abrir e publicar
Para testar, abra `index.html` em um navegador. Para disponibilizar na internet, publique a pasta em um serviço de hospedagem estática (por exemplo, Netlify ou Vercel). Envie junto o `config.js` já configurado.

## 4. Personalizar os preços
No painel do Supabase, abra **Table Editor** > `services`. Edite a coluna `price` de Manicure e Pedicure. O preço aparece automaticamente no site. A área de edição de preços dentro do painel visual pode ser adicionada numa próxima etapa; por enquanto, altere nessa tabela.

## 5. Configurar os dias
Entre no site em **Área da Fernanda**, faça login e marque os dias da semana em que atende. O banco vem inicialmente configurado de segunda a sábado, mas você pode alterar.

## Regras de funcionamento
- Cada horário dura uma hora.
- Expediente configurado: 09:00 às 18:00.
- Os horários possíveis começam às 09:00 e o último começa às 17:00.
- Um horário ocupado ou bloqueado aparece vermelho.
- Um horário livre aparece verde.
- Cancelar um agendamento libera novamente o horário.
- A disponibilidade pública mostra somente o estado livre/ocupado; dados pessoais ficam restritos ao painel autenticado.

## Observação importante
Este é o projeto-base pronto para configurar. O banco e o WhatsApp só funcionarão depois de inserir as credenciais do seu projeto Supabase e o número real da Fernanda em `config.js`, e depois de publicar o site.
