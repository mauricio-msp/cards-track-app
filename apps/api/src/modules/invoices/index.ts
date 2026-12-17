import { db } from '@/db'
import { CloseInvoiceUseCase } from '@/modules/invoices/application/use-cases/close-invoice/close-invoice.use-case'
import { CreateInvoicePaymentUseCase } from '@/modules/invoices/application/use-cases/create-invoice-payment/create-invoice-payment.use-case'
import { DeleteInvoicePaymentUseCase } from '@/modules/invoices/application/use-cases/delete-invoice-payment/delete-invoice-payment.use-case'
import { GetClosePreviewUseCase } from '@/modules/invoices/application/use-cases/get-close-preview/get-close-preview.use-case'
import { GetInvoiceUseCase } from '@/modules/invoices/application/use-cases/get-invoice/get-invoice.use-case'
import { ReopenInvoiceUseCase } from '@/modules/invoices/application/use-cases/reopen-invoice/reopen-invoice.use-case'
import { UpdateInvoicePaymentUseCase } from '@/modules/invoices/application/use-cases/update-invoice-payment/update-invoice-payment.use-case'
import { CloseInvoiceController } from '@/modules/invoices/http/controllers/close-invoice.controller'
import { GetClosePreviewController } from '@/modules/invoices/http/controllers/get-close-preview.controller'
import { GetInvoiceController } from '@/modules/invoices/http/controllers/get-invoice.controller'
import {
  CreateInvoicePaymentController,
  DeleteInvoicePaymentController,
  UpdateInvoicePaymentController,
} from '@/modules/invoices/http/controllers/invoice-payments.controller'
import { ReopenInvoiceController } from '@/modules/invoices/http/controllers/reopen-invoice.controller'
import { invoicesRoutes } from '@/modules/invoices/http/routes'
import { InvoicesRepository } from '@/modules/invoices/infra/invoices.repository'

const repository = new InvoicesRepository(db)

const controllers = {
  getInvoice: new GetInvoiceController(new GetInvoiceUseCase(repository)),
  getClosePreview: new GetClosePreviewController(new GetClosePreviewUseCase(repository)),
  closeInvoice: new CloseInvoiceController(new CloseInvoiceUseCase(repository)),
  reopenInvoice: new ReopenInvoiceController(new ReopenInvoiceUseCase(repository)),
  createPayment: new CreateInvoicePaymentController(new CreateInvoicePaymentUseCase(repository)),
  updatePayment: new UpdateInvoicePaymentController(new UpdateInvoicePaymentUseCase(repository)),
  deletePayment: new DeleteInvoicePaymentController(new DeleteInvoicePaymentUseCase(repository)),
}

export const invoicesModule = invoicesRoutes(controllers)
