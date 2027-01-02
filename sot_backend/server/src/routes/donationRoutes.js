import { Router } from 'express';
import {
  fetchDonationInvoice,
  getDonationById,
  getDonations,
  getMidtransConfig,
  getMidtransStatusSync,
  patchVerifyDonation,
  postGatewayWebhook,
  postManualDonation,
  postMidtransSnapToken,
  postPublicDonation,
  postSimulatePayment,
  putDonation,
  removeDonation,
  trackDonations,
} from '../controllers/donationController.js';
import { requireRole, verifyToken } from '../middleware/authMiddleware.js';
import { noCacheHeaders } from '../middleware/cacheMiddleware.js';
import { requireBodyFields } from '../middleware/validateMiddleware.js';

const donationRouter = Router();

// Endpoint Publik (Guest / Donatur Tanpa Login)
donationRouter.get('/midtrans-config', getMidtransConfig);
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
donationRouter.post('/:id/snap-token', postMidtransSnapToken);
donationRouter.get('/:id/midtrans-status', getMidtransStatusSync);
donationRouter.post(
  '/:id/simulate-payment',
  requireBodyFields(['action']),
  postSimulatePayment
);

// Endpoint Terproteksi (Admin Sedekah & Super Admin)
donationRouter.get(
  '/',
  noCacheHeaders,
  verifyToken,
  requireRole('Admin Sedekah', 'super_admin'),
  getDonations
);
donationRouter.post(
  '/manual',
  noCacheHeaders,
  verifyToken,
  requireRole('Admin Sedekah', 'super_admin'),
  requireBodyFields(['programId', 'amount']),
  postManualDonation
);
donationRouter.get(
  '/:id',
  noCacheHeaders,
  verifyToken,
  requireRole('Admin Sedekah', 'super_admin'),
  getDonationById
);
donationRouter.patch(
  '/:id/verify',
  noCacheHeaders,
  verifyToken,
  requireRole('Admin Sedekah', 'super_admin'),
  requireBodyFields(['status']),
  patchVerifyDonation
);
donationRouter.put(
  '/:id',
  noCacheHeaders,
  verifyToken,
  requireRole('Admin Sedekah', 'super_admin'),
  putDonation
);
donationRouter.patch(
  '/:id',
  noCacheHeaders,
  verifyToken,
  requireRole('Admin Sedekah', 'super_admin'),
  putDonation
);
donationRouter.delete(
  '/:id',
  noCacheHeaders,
  verifyToken,
  requireRole('Admin Sedekah', 'super_admin'),
  removeDonation
);

export default donationRouter;
