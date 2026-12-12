import { InlineKeyboard } from "grammy";
import type { InlineKeyboardButton } from "grammy/types";
import { type Conversation } from "@grammyjs/conversations";
import { fullCreateUser, updateSubsSchema } from "../db/db.repository.ts";
import { type SBEvents } from "../types.ts";
import type { MyContext } from "./tg.main.ts";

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
    ['Cancel', 'button-cancel']
].map(([text, data]) => [InlineKeyboard.text(text!, data!)]);

const SBEventsKeyboard: any = InlineKeyboard.from(SBEventsList);

export async function fullCreateUserConversation( conversation: Conversation<MyContext, MyContext>, ctx: MyContext ) {
    if (!ctx.from) return;
    const userId = String(ctx.from.id)

    while (true) {
        await ctx.reply('Enter the full address of your endpoint (HTTPS protocol, redirects disabled, port 443), for example: https://localhost:443/api');

        const endpoint = await conversation.waitFor('message:text')

        await ctx.reply(`Your endpoint: ${endpoint.message.text} ? This action is irreversible. Enter ‘Yes’ to continue`)

        const answer = await conversation.waitFor('message:text')

        if ( answer.message.text.toLowerCase() === 'yes' ) {
            try {
                const key = await conversation.external(() => fullCreateUser(undefined, userId, endpoint.message.text))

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

        const dbRes = await conversation.external(() => updateSubsSchema(undefined, eventName, userId))

        if ( dbRes[0] !== undefined ) {
            await ctx.reply(`The value has been changed to ${dbRes[0][eventName]}`)
        } else {
            await ctx.reply('You are not registered yet')
        };
    };
};