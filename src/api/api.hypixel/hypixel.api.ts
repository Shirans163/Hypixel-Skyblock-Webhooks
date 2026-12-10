import Hypixel from 'hypixel-api-reborn';

const hypixel = new Hypixel.Client(String(process.env.API_HYPIXEL_TOKEN));

const government = await hypixel.getSkyblockGovernment();