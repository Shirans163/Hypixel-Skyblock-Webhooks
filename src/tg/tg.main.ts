import { Bot, Context, type NextFunction } from 'grammy';
import { limit } from '@grammyjs/ratelimiter';
import { conversations, createConversation, type ConversationFlavor, type Conversation } from "@grammyjs/conversations";
import { fullCreateUserConversation, redefineConversation, subsViewConversation, verificationConversation } from './tg.conversation.ts';

export type MyContext = ConversationFlavor<Context & { safeUserId: string, safeChatId: string }>;

const bot = new Bot<MyContext>(String(process.env.API_TG_TOKEN))

bot.api.setMyCommands([
    { command: 'start', description: 'Start' },
    { command: 'getkey', description: 'Get key' },
    { command: 'subs', description: 'Webhook Subscriptions' },
    { command: 'cancel', description: 'Force Quit', },
    { command: 'verification', description: 'Verification your endpoint'},
    { command: 'redefine', description: 'Redefine the endpoint'},
]);

bot.use(limit({
    timeFrame: 2000,
    limit: 3,
    keyGenerator: (ctx) => {
        return ctx.from?.id.toString();
    },
    onLimitExceeded: async (ctx) => {
        await ctx.reply('Too many requests, please wait a couple of seconds.').catch(() => {});
    },
}));

bot.use(async (ctx: MyContext, next: NextFunction) => {
    if (!ctx.from) {
        return;
    };

    ctx.safeUserId = String(ctx.from.id);
    ctx.safeChatId = ctx.chat ? String(ctx.chat.id) : ctx.safeUserId;

    await next();
});

bot.use(conversations());
bot.use(createConversation(fullCreateUserConversation));
bot.use(createConversation(subsViewConversation));
bot.use(createConversation(verificationConversation));
bot.use(createConversation(redefineConversation));

bot.command('cancel', async (ctx) => {
  await ctx.conversation.exitAll();
  await ctx.reply('The action has been canceled');
});

bot.command('getkey', async (ctx) => {
    await ctx.conversation.enter('fullCreateUserConversation');
});

bot.command('subs', async (ctx) => {
    await ctx.conversation.enter('subsViewConversation');
});

bot.command('verification', async (ctx) => {
    await ctx.conversation.enter('verificationConversation');
});

bot.command('redefine', async (ctx) => {
    await ctx.conversation.enter('redefineConversation');
});

bot.catch((err) => {
    console.error('Bot error', err.error);
});

export const botStart = () => bot.start()