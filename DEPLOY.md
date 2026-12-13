# Invoice Studio

## Run locally

Needs Node 20.6+ and MySQL (`mysqld` on your PATH).

```sh
npm install
npm run db:local     # terminal 1: private test MySQL on port 3307
npm start            # terminal 2: http://127.0.0.1:3000
npm test             # terminal 3: API tests
```

The login password is `APP_PASSWORD` in `.env`. Copy `.env.example` to `.env` if it is missing.
Tables are created, and the three businesses and starter clients loaded, on first start.

## Deploy to an Ubuntu/Debian VPS

You need a domain (or subdomain) pointing at the VPS. Run these on the VPS.

1. Install Node 20.6 or newer (from nodejs.org or NodeSource), then:

       sudo apt install mysql-server nginx certbot python3-certbot-nginx git

2. Get the code:

       sudo useradd --system --home /opt/invoice-studio --shell /usr/sbin/nologin invoice
       sudo git clone <your-repo-url> /opt/invoice-studio
       cd /opt/invoice-studio && sudo npm ci --omit=dev

3. Create the database (`sudo mysql`), with your own strong password:

       CREATE DATABASE invoice_studio CHARACTER SET utf8mb4;
       CREATE USER 'invoice'@'127.0.0.1' IDENTIFIED BY 'CHANGE_ME';
       GRANT ALL ON invoice_studio.* TO 'invoice'@'127.0.0.1';

4. Configure:

       sudo cp .env.example .env
       openssl rand -hex 32              # use as SESSION_SECRET
       sudo nano .env                    # set APP_PASSWORD, SESSION_SECRET, DB_PASSWORD, COOKIE_SECURE=true
       sudo chown root:invoice .env && sudo chmod 640 .env

5. Start the app:

       sudo cp deploy/invoice-studio.service /etc/systemd/system/
       sudo systemctl daemon-reload && sudo systemctl enable --now invoice-studio
       systemctl status invoice-studio   # check `which node` matches ExecStart

6. Publish it with HTTPS (edit the domain in the file first):

       sudo cp deploy/nginx.conf /etc/nginx/sites-available/invoice-studio
       sudo ln -s /etc/nginx/sites-available/invoice-studio /etc/nginx/sites-enabled/
       sudo nginx -t && sudo systemctl reload nginx
       sudo certbot --nginx -d invoices.example.com

   With `COOKIE_SECURE=true`, sign-in works only over HTTPS.

## Update

    cd /opt/invoice-studio && sudo git pull && sudo npm ci --omit=dev && sudo systemctl restart invoice-studio

## Back up

    sudo mysqldump --single-transaction invoice_studio | gzip > invoice-studio-$(date +%F).sql.gz

Run it daily from cron and keep a copy off the VPS.
