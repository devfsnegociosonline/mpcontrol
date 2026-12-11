<p align="center"><img src="assets/logo.png" alt="Sócio Control" width="300"></p>

Controle de custos e DRE dos sócios. App web simples (HTML/CSS/JS, sem build), hospedado no GitHub Pages, com dados no Supabase. Funciona no computador e pode ser instalado no celular (PWA).

## Telas
- **Painel**: gasto do mês, pago x a pagar, comparação com o mês anterior, gastos por categoria, contas a pagar.
- **Lançamentos**: despesas do mês com "pago" (data + observação), comprovante opcional, e receitas por canal.
- **DRE**: mensal (com mês anterior) e anual.
- **Busca**: por texto, categoria, período e situação.
- **Ajustes**: gastos recorrentes, categorias, canais de receita, nome, modo escuro.

## Configurar o Supabase (uma vez)
1. Crie um projeto no Supabase.
2. **SQL Editor** › New query › cole o conteúdo de [`supabase/schema.sql`](supabase/schema.sql) › **Run**.
3. **Authentication › Sign In / Providers**: desligue **Allow new users to sign up** (só os sócios entram).
4. **Authentication › Users › Add user** (ou *Invite*): crie o usuário de cada sócio.
5. **Authentication › URL Configuration**: em *Site URL* coloque o endereço do app no GitHub Pages.
6. **Project Settings › API**: copie *Project URL* e a chave *anon/publishable* para [`js/config.js`](js/config.js).

Sem `config.js` preenchido o app abre em **modo demonstração** (dados de exemplo salvos só no navegador). Também dá para forçar com `?demo` no endereço.

## Rodar localmente
```
python3 -m http.server 8000
```
e abra http://localhost:8000/?demo
