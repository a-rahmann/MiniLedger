import { Router } from 'express';
import { loanController } from '../controllers/loanController';
import { authenticate } from '../middleware/auth';
import { uploadReceipt } from '../middleware/upload';

const router = Router();

// All loan routes require authentication
router.use(authenticate);

// List all loans
router.get('/', (req, res, next) => loanController.listLoans(req, res, next));

// Create a new loan (supports optional receipt upload in multipart/form-data or json)
router.post(
  '/',
  (req, res, next) => {
    // If multipart/form-data, process with multer, otherwise skip straight to next
    const contentType = req.headers['content-type'] || '';
    if (contentType.includes('multipart/form-data')) {
      uploadReceipt.single('receipt')(req, res, next);
    } else {
      next();
    }
  },
  (req, res, next) => loanController.createLoan(req, res, next)
);

// Get a single loan
router.get('/:id', (req, res, next) => loanController.getLoanById(req, res, next));

// Update loan details (friendName, amount, dueDate, description)
router.put('/:id', (req, res, next) => loanController.updateLoan(req, res, next));
router.patch('/:id', (req, res, next) => loanController.updateLoan(req, res, next));

// Delete a loan
router.delete('/:id', (req, res, next) => loanController.deleteLoan(req, res, next));

// Mark a loan as repaid
router.patch('/:id/repay', (req, res, next) => loanController.markAsRepaid(req, res, next));

// Upload receipt for an existing loan
router.post(
  '/:id/receipt',
  uploadReceipt.single('receipt'),
  (req, res, next) => loanController.uploadReceipt(req, res, next)
);

// Securely view/download receipt image for the owner only
router.get('/:id/receipt', (req, res, next) => loanController.getReceipt(req, res, next));

export default router;
