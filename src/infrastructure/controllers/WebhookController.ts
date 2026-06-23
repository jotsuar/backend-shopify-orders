import {
  Body,
  Controller,
  Headers,
  HttpCode,
  HttpStatus,
  Logger,
  Post,
  UnauthorizedException,
} from '@nestjs/common';
import {
  ApiBody,
  ApiHeader,
  ApiOperation,
  ApiResponse,
  ApiTags,
} from '@nestjs/swagger';
import { createHmac, timingSafeEqual } from 'crypto';
import { ConfigService } from '@nestjs/config';
import { ReceiveShopifyOrderUseCase } from '../../application/use-cases/ReceiveShopifyOrderUseCase';
import { ShopifyWebhookDto } from '../dtos/ShopifyWebhookDto';

class WebhookResponseDto {
  ok: boolean;
  queued: boolean;
}

@ApiTags('webhooks')
@Controller('webhooks')
export class WebhookController {
  private readonly logger = new Logger(WebhookController.name);

  constructor(
    private readonly receiveOrderUseCase: ReceiveShopifyOrderUseCase,
    private readonly config: ConfigService,
  ) {}

  @Post('shopify')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({
    summary: 'Receive Shopify order/create webhook',
    description:
      'Receives an `orders/create` payload from Shopify. Validates the HMAC signature, ' +
      'persists the order as PENDING, and enqueues it for async processing. ' +
      'Always responds 200 OK immediately (fire-and-forget).',
  })
  @ApiHeader({
    name: 'x-shopify-hmac-sha256',
    description: 'Base64-encoded HMAC-SHA256 of the request body signed with the webhook secret',
    required: false,
  })
  @ApiBody({ type: ShopifyWebhookDto })
  @ApiResponse({
    status: 200,
    description: 'Webhook received. `queued: false` if the order was already registered (idempotent).',
    schema: {
      example: { ok: true, queued: true },
    },
    type: WebhookResponseDto,
  })
  @ApiResponse({ status: 400, description: 'Validation error in the payload' })
  @ApiResponse({ status: 401, description: 'Invalid or missing HMAC signature' })
  async receiveOrder(
    @Body() dto: ShopifyWebhookDto,
    @Headers('x-shopify-hmac-sha256') hmacHeader?: string,
  ): Promise<WebhookResponseDto> {
    this.verifyHmac(JSON.stringify(dto), hmacHeader);
    const result = await this.receiveOrderUseCase.execute(dto);
    return { ok: true, queued: result.queued };
  }

  private verifyHmac(body: string, hmacHeader?: string): void {
    const secret = this.config.get<string>('SHOPIFY_WEBHOOK_SECRET');
    if (!secret) return;

    if (!hmacHeader) {
      throw new UnauthorizedException('Missing HMAC header');
    }

    const digest = createHmac('sha256', secret).update(body, 'utf8').digest('base64');
    const expected = Buffer.from(digest);
    const provided = Buffer.from(hmacHeader);

    if (
      expected.length !== provided.length ||
      !timingSafeEqual(expected, provided)
    ) {
      this.logger.warn('Invalid Shopify HMAC signature');
      throw new UnauthorizedException('Invalid HMAC signature');
    }
  }
}
