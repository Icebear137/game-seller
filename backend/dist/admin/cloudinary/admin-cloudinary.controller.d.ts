import { ConfigService } from '@nestjs/config';
export declare class AdminCloudinaryController {
    private readonly config;
    constructor(config: ConfigService);
    sign(body: {
        folder?: string;
    } | undefined): {
        message: string;
        cloudName?: undefined;
        apiKey?: undefined;
        folder?: undefined;
        timestamp?: undefined;
        signature?: undefined;
    } | {
        cloudName: string;
        apiKey: string;
        folder: string;
        timestamp: number;
        signature: string;
        message?: undefined;
    };
}
