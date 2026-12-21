# Hypixel SkyBlock Webhooks

A webhook service that sends notifications about scheduled Hypixel SkyBlock events to your own HTTPS endpoints.

Subscribe to the events you're interested in and receive notifications automatically — no need to constantly check the game.

Telegram bot for obtaining keys: @hypixel_skyblock_webhooks_bot

## Project Status

<badge>Experimental · In Development</badge>

This project is currently under active development. Its API, features, and internal architecture may change without notice.

The current version focuses on scheduled SkyBlock event notifications. Future plans include:

- Support for unique events triggered by specific conditions.
- More flexible event subscriptions.
- Exploring polling- and push-based event detection.
- Additional API capabilities and integrations.

Some planned features may take a while to implement. Contributions, suggestions, and feedback are welcome.

## Features

- **Automated notifications** — receive notifications about scheduled SkyBlock events.
- **Custom endpoints** — configure your own webhook URL.
- **Event subscriptions** — choose which events you want to receive.
- **Request signing** — every webhook request is signed using HMAC-SHA256.
- **Replay protection** — timestamps and unique event IDs help receivers reject outdated or duplicate requests.
- **Reliable delivery** — failed requests are retried automatically.

## Supported Events

| Event | Description |
|---|---|
| Dark Auction | Notifications about upcoming Dark Auctions |
| Jacob's Farming Contest | Notifications about upcoming contests |
| Jerry's Workshop | Notifications about the Workshop |
| Jerry's Season | Notifications about the event |
| New Year Celebration | Notifications about the celebration |
| Spooky Festival | Notifications about the festival |
| Traveling Zoo | Notifications about the Traveling Zoo |
| Fishing Festival | Notifications about the Fishing Festival |
| Extra Event | Notifications about the Extra Event |
| Stock Exchange | Notifications about the Stock Exchange |
| Cult of the Fallen Star | Notifications about the Cult of the Fallen Star |

## How It Works

1. Obtain an API token through the Telegram bot.
2. Configure your webhook endpoint.
3. Subscribe to the events you want to receive.
4. The service sends a POST request to your endpoint when an event is approaching.
5. Verify the request signature before processing the payload.

### Example Payload

```json
{
    "type": "DARK_AUCTION",
    "eventId": "dark_auction:500:3:12:1",
    "message": "A Dark Auction is starting soon!"
}
```

### Webhook Headers

Each request includes the following headers:

| Header | Description |
|---|---|
| `X-Webhook-Timestamp` | Unix timestamp in milliseconds |
| `X-Webhook-Event-Id` | Unique identifier of the event |
| `X-Webhook-Signature` | HMAC-SHA256 signature |

The signature is calculated using the following data:

```text
timestamp.eventId.body
```

The receiver should verify the signature, check the timestamp and reject event IDs that have already been processed.

## Tech Stack

- Node.js
- TypeScript
- PostgreSQL
- Redis
- BullMQ
- grammY

## Self-hosting

### Requirements

- Node.js
- PostgreSQL
- Redis

### Installation

```bash
git clone <repository-url>
cd <project-directory>

npm install
```

Configure your environment variables:

```env
API_TG_TOKEN=123
DB_HOST=127.0.0.1
DB_PORT=5432
DB_USER=your_user
DB_PASSWORD=your_password
DB_DATABASE=your_database
BLOCKED_IPS=0.0.0.0,1.1.1.1
```

Add any other required configuration variables before starting the application.

### Running

```bash
npm start
```

Replace the command above with the actual production start command if your project uses a different script.

## Security

- Keep your API tokens private.
- Always verify webhook signatures.
- Check webhook timestamps to prevent replay attacks.
- Process event IDs idempotently to avoid duplicate actions.
- Use HTTPS for webhook endpoints.