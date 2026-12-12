import axios from 'axios';
import { SBDate } from '../api.crons/crons.service.ts';

export interface SkyblockGovernmentMinister {
    key: string,
    name: string,
    perk: {name: string, description: string, minister: boolean},
};

export interface SkyblockGovernmentMayor {
    key: string,
    name: string,
    perks: {name: string, description: string}[],
    minister: SkyblockGovernmentMinister,
};

export interface SkyblockGovernmentRawData {
    success: boolean,
    lastUpdated: number,
    mayor: SkyblockGovernmentMayor,
};

export class SkyblockGovernment {
    public readonly data: SkyblockGovernmentRawData
    public readonly expiredAt: SBDate
    public readonly cached: boolean
    private readonly apiEndpoint: string

    private constructor(data: SkyblockGovernmentRawData, expiredAt: SBDate, cached: boolean, apiEndpoint: string) {
        this.data = data
        this.expiredAt = expiredAt
        this.cached = cached
        this.apiEndpoint = apiEndpoint
    };

    public static async create(cached: boolean = true, apiEndpoint: string = 'https://api.hypixel.net/v2/resources/skyblock/election'): Promise<SkyblockGovernment> {
        const response = await axios.get<SkyblockGovernmentRawData>(apiEndpoint);
        const currentSBDate: SBDate = new SBDate();
        const expiredSBDate: SBDate = currentSBDate.month > 4 || (currentSBDate.month === 4 && currentSBDate.day >= 26)
            ? {'year': currentSBDate.year + 1, 'month': 4, 'day': 26} 
            : {'year': currentSBDate.year , 'month': 4, 'day': 26} // This is the date the elections end. (zero-based indexing)

        return new SkyblockGovernment(response.data, expiredSBDate, cached, apiEndpoint);
    };

    public isFresh(): boolean {
        const currentSBDate: SBDate = new SBDate();

        if (currentSBDate.year !== this.expiredAt.year) {
            return currentSBDate.year < this.expiredAt.year;
        };
        if (currentSBDate.month !== this.expiredAt.month) {
            return currentSBDate.month < this.expiredAt.month;
        };
        return currentSBDate.day < this.expiredAt.day;
    };

    public async cachedData(cached: boolean = true): Promise<SkyblockGovernment> {
        if (!this.cached) throw new Error('cached false');

        if (this.isFresh()) {
            return this
        } else {
            return await SkyblockGovernment.create(cached, this.apiEndpoint);
        };
    };
};