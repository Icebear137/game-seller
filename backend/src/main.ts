import { NestFactory } from '@nestjs/core';
import { AppModule } from './app.module';
import express from 'express';

async function bootstrap() {
  // Disable Nest's default body parser so we can attach
  // Stripe raw-body middleware BEFORE JSON parsing.
  const app = await NestFactory.create(AppModule, { bodyParser: false });
  app.setGlobalPrefix('api');

  // Stripe webhook needs raw body for signature verification
  app.use('/api/stripe/webhook', express.raw({ type: 'application/json' }));
  // Re-enable JSON parsing for the rest of the app
  app.use(express.json({ limit: '1mb' }));
  app.use(express.urlencoded({ extended: true }));

  app.enableCors({
    origin: true,
    credentials: true,
  });

  await app.listen(process.env.PORT ?? 3002);
}
void bootstrap();
