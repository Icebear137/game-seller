import { ConfigService } from '@nestjs/config';
export declare class EmailService {
    private readonly config;
    private readonly logger;
    private readonly transporter;
    constructor(config: ConfigService);
    isConfigured(): boolean;
    sendText(params: {
        to: string;
        subject: string;
        text: string;
    }): Promise<boolean>;
}
