import { InlineKeyboard } from "grammy";
import type { InlineKeyboardButton } from "grammy/types";
import crypto from 'node:crypto';
import { type Conversation } from "@grammyjs/conversations";
import { database, fullCreateUser, readUser, redefineEndpoint, updateSubsSchema, verifUser } from "../db/db.repository.ts";
import { type SBEvents } from "../types.ts";
import axios from 'axios';
import type { MyContext } from "./tg.main.ts";
import { newAgent, validate } from "../api/api.main/main.validator.ts";

const SBEventsList: InlineKeyboardButton[][] = [
    ['Dark Auction', 'button-dark_auction'],
    ['Jacob\'s Farming Contest', 'button-jacobs_farming_contest'], 
    ['Jerry Workshop', 'button-jerry_workshop'], 
    ['Jerry Season', 'button-jerry_season'], 
    ['New Year', 'button-new_year'], 
    ['Spooky Festival', 'button-spooky'], 
    ['Zoo', 'button-zoo'],
    ['Fishing Festival', 'button-fishing'],
    ['Extra Event', 'button-extra'],
    ['Stock Exchange', 'button-stock'],
    ['Cult of the Fallen star', 'button-f_star'],
    ['Cancel', 'button-cancel']
].map(([text, data]) => [InlineKeyboard.text(text!, data!)]);

const SBEventsKeyboard: any = InlineKeyboard.from(SBEventsList);

export async function fullCreateUserConversation( conversation: Conversation<MyContext, MyContext>, ctx: MyContext ) {
    if (!ctx.from) return;
    const userId = String(ctx.from.id)

    while (true) {
        await ctx.reply('Enter the full address of your endpoint (HTTPS protocol, redirects disabled, port 443), for example: https://example.com:443/api');

        const endpoint = await conversation.waitFor('message:text')

        await ctx.reply(`Your endpoint: \`\`\`${endpoint.message.text}\`\`\`? This action is irreversible\\. Enter ‘Yes’ to continue or 'No' to cancel\\.`, { parse_mode: 'MarkdownV2' });

        if (await enterYesOrNo(conversation, ctx) === false) return;

        try {
            const address = await conversation.external(() => validate(endpoint.message.text));
            if (!address.LUPAddress) throw new Error();

            const lupAddress = address.LUPAddress;

            const key = await conversation.external(() => database.databaseDeco(() => fullCreateUser(undefined, userId, endpoint.message.text, lupAddress.address, lupAddress.family)));

            if (key !== undefined) {
                await ctx.reply(`Your key: ${key}`)
            } else {
                await ctx.reply('Something went wrong. Please try again later.')
            };
        } catch {
            await ctx.reply('Something went wrong. Please try again later.')
        } finally {
            break;
        };
    };
};

export async function subsViewConversation( conversation: Conversation<MyContext, MyContext>, ctx: MyContext ) {
    if (!ctx.from) return;
    const userId = String(ctx.from.id)

    await ctx.reply('Select which webhook you want to enable or disable', {
        reply_markup: SBEventsKeyboard
    });

    const response = await conversation.waitForCallbackQuery(/^button-/, {
        otherwise: ctx => ctx.reply("Please click the button")
    });

    await response.answerCallbackQuery()

    if ( response.callbackQuery.data === 'button-cancel' ) {
        await ctx.reply('The action has been canceled');
        return;
    } else {
        const eventName: SBEvents = response.callbackQuery.data.split('-')[1] as SBEvents

        const dbRes = await conversation.external(() => database.databaseDeco(() => updateSubsSchema(undefined, eventName, userId)))

        if (dbRes[0]) {
            await ctx.reply(`The value has been changed to ${dbRes[0][eventName]}`)
        } else {
            await ctx.reply('You are not registered yet')
        };
    };
};

async function enterYesOrNo(conversation: Conversation<MyContext, MyContext>, ctx: MyContext): Promise<boolean> {
    while (true) {
        const response = await conversation.waitFor('message:text');

        if (response.message.text.toLowerCase() === 'yes') {
            return true;
        } else if (response.message.text.toLowerCase() === 'no') {
            await ctx.reply('The action has been canceled');
            return false;
        } else {
            await ctx.reply("Please reply with either 'Yes' or 'No'")
        };
    };
};

export async function verificationConversation(conversation: Conversation<MyContext, MyContext>, ctx: MyContext) {
    if (!ctx.from) return;
    const userId = String(ctx.from.id)

    await ctx.reply(
`Verification is very simple \\- just follow these instructions:
\\- Create an endpoint at the provided path on your server matching the domain you specified earlier \\(see the Express\\.js example below\\)\\.
\\- Your endpoint should accept a GET request from our server and simply respond with status 200\\.
That's it\\! Once everything is set up correctly, verification will complete and you'll be able to receive webhooks\\.
\`\`\`js
const app = express()

app.get('/841e9eadcca0661c2ad3440a6323f591ae593f67304a32f60b0a6b552e29fc7d', (req, res) => {
    res.sendStatus(200);
})
\`\`\`
If you're ready, send 'Yes' to receive your endpoint path, or 'No' to postpone verification\\.`,
{ parse_mode: "MarkdownV2" }
    );

    if (await enterYesOrNo(conversation, ctx) === false) return;

    const key = await conversation.external(() => crypto.randomBytes(32).toString('hex'));

    await ctx.reply(`Your endpoint path: \`\`\`${key}\`\`\`\\. Send 'Yes' once you have finished setting up the endpoint, or 'No' to cancel\\.`, { parse_mode: "MarkdownV2" });

    if (await enterYesOrNo(conversation, ctx) === false) return;

    const dbRes = await conversation.external(() => readUser(undefined, ctx.safeUserId))

    if (!dbRes[0]) {
        await ctx.reply('You are not registered yet')
        throw new Error()
    };

    const baseUrl = dbRes[0]!.endpoint.endsWith('/') 
        ? dbRes[0]!.endpoint 
        : `${dbRes[0]!.endpoint}/`;
    const url = new URL(key, baseUrl);

    try {
        const res = await conversation.external(async () => {
            const agent = newAgent(dbRes[0]!.rawIpAddress, dbRes[0]!.rawIpFamily)
            try {
                const res = await axios.get(url.href, {
                    httpsAgent: agent,
                    proxy: false,

                    maxRedirects: 0,
                    timeout: 5000,

                    maxBodyLength: 64 * 1024,
                    maxContentLength: 64 * 1024,
                })
                return res.status
            } finally {
                agent.destroy();
            }
        });

        if (res !== 200) throw new Error();

        const dbVerifRes = await conversation.external(() => verifUser(undefined, ctx.safeUserId));

        if (!dbVerifRes[0]) {
            await ctx.reply('A service error occurred and your endpoint could not be verified. Please try again later.');
            throw new Error();
        };

        await ctx.reply('Your endpoint has been verified!');
    } catch (e) {
        await ctx.reply('An error occurred and verification failed.');
    };
};

export async function redefineConversation(conversation: Conversation<MyContext, MyContext>, ctx: MyContext) {
    if (!ctx.from) return;
    const userId = String(ctx.from.id)

    while (true) {
        await ctx.reply('Enter the full address of your endpoint (HTTPS protocol, redirects disabled, port 443), for example: https://example.com:443/api');

        const endpoint = await conversation.waitFor('message:text')

        await ctx.reply(`Your endpoint: \`\`\`${endpoint.message.text}\`\`\`? This action is irreversible\\. Enter ‘Yes’ to continue or 'No' to cancel\\.`, { parse_mode: 'MarkdownV2' });

        if (await enterYesOrNo(conversation, ctx) === false) return;

        try {
            const address = await conversation.external(() => validate(endpoint.message.text));
            if (!address.LUPAddress) throw new Error();

            const lupAddress = address.LUPAddress;

            const key = await conversation.external(() => database.databaseDeco(() => redefineEndpoint(undefined, userId, endpoint.message.text, lupAddress.address, lupAddress.family)));

            if (key.length !== 0) {
                await ctx.reply(`Your key: ${key[0]?.user_token}`)
            } else {
                await ctx.reply('Something went wrong. Please try again later.')
            };
        } catch {
            await ctx.reply('Something went wrong. Please try again later.')
        } finally {
            break;
        };
    };
};