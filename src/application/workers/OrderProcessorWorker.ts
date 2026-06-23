import { Processor, WorkerHost } from '@nestjs/bullmq';
import { Logger } from '@nestjs/common';
import { Job } from 'bullmq';
import { ProcessOrderUseCase } from '../use-cases/ProcessOrderUseCase';
import { ORDERS_QUEUE } from '../use-cases/ReceiveShopifyOrderUseCase';

@Processor(ORDERS_QUEUE)
export class OrderProcessorWorker extends WorkerHost {
  private readonly logger = new Logger(OrderProcessorWorker.name);

  constructor(private readonly processOrderUseCase: ProcessOrderUseCase) {
    super();
  }

  async process(job: Job<{ orderId: string }>): Promise<void> {
    const { orderId } = job.data;
    this.logger.log(`Processing job ${job.id} — orderId: ${orderId} (attempt ${job.attemptsMade + 1})`);

    await this.processOrderUseCase.execute(orderId);
  }
}
