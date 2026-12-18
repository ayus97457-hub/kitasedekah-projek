import { Router } from 'express';
import {
  fetchDonationInvoice,
  getDonationById,
  getDonations,
  patchVerifyDonation,
  postGatewayWebhook,
  postManualDonation,
  postPublicDonation,
  postSimulatePayment,
  putDonation,
  removeDonation,
  trackDonations,
} from '../controllers/donationController.js';
import { requireRole, verifyToken } from '../middleware/authMiddleware.js';
import { requireBodyFields } from '../middleware/validateMiddleware.js';

const donationRouter = Router();

// Endpoint Publik (Guest / Donatur Tanpa Login)
donationRouter.get('/track', trackDonations);
donationRouter.post(
  '/',
  requireBodyFields(['programId', 'amount']),
  postPublicDonation
);
donationRouter.post(
  '/webhook',
  requireBodyFields(['order_id', 'transaction_status']),
  postGatewayWebhook
);
donationRouter.get('/:id/invoice', fetchDonationInvoice);
donationRouter.post(
  '/:id/simulate-payment',
  requireBodyFields(['action']),
  postSimulatePayment
);

// Endpoint Terproteksi (Khusus Admin Sedekah)
donationRouter.get('/', verifyToken, requireRole('Admin Sedekah'), getDonations);
donationRouter.post(
  '/manual',
  verifyToken,
  requireRole('Admin Sedekah'),
  requireBodyFields(['programId', 'amount']),
  postManualDonation
);
donationRouter.get('/:id', verifyToken, requireRole('Admin Sedekah'), getDonationById);
donationRouter.patch(
  '/:id/verify',
  verifyToken,
  requireRole('Admin Sedekah'),
  requireBodyFields(['status']),
  patchVerifyDonation
);
donationRouter.put('/:id', verifyToken, requireRole('Admin Sedekah'), putDonation);
donationRouter.patch('/:id', verifyToken, requireRole('Admin Sedekah'), putDonation);
donationRouter.delete('/:id', verifyToken, requireRole('Admin Sedekah'), removeDonation);

export default donationRouter;
