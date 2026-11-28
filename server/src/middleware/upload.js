import multer from 'multer';
import path from 'path';

// Logos
const logoStorage = multer.diskStorage({
  destination: 'uploads/logos',
  filename: (req, file, cb) => {
    const uniqueSuffix = Date.now() + '-' + Math.round(Math.random() * 1e9);
    cb(null, req.agent.id + '-' + uniqueSuffix + path.extname(file.originalname));
  }
});

// Packages
const packageStorage = multer.diskStorage({
  destination: 'uploads/packages',
  filename: (req, file, cb) => {
    const uniqueSuffix = Date.now() + '-' + Math.round(Math.random() * 1e9);
    cb(null, req.agent.id + '-pkg-' + uniqueSuffix + path.extname(file.originalname));
  }
});

// Filter
const fileFilter = (req, file, cb) => {
  const allowedFileTypes = /jpeg|jpg|png|webp|svg/;
  const extname = allowedFileTypes.test(path.extname(file.originalname).toLowerCase());
  const mimetype = allowedFileTypes.test(file.mimetype);

  if (mimetype && extname) {
    return cb(null, true);
  } else {
    cb(new Error('Only image files (jpeg, jpg, png, webp, svg) are allowed!'), false);
  }
};

// KYC Document Storage & Filter
import fs from 'fs';
const kycDir = 'uploads/kyc';
if (!fs.existsSync(kycDir)) {
  fs.mkdirSync(kycDir, { recursive: true });
}

const kycStorage = multer.diskStorage({
  destination: (req, file, cb) => {
    cb(null, kycDir);
  },
  filename: (req, file, cb) => {
    const uniqueSuffix = Date.now() + '-' + Math.round(Math.random() * 1e9);
    const agentId = req.agent ? req.agent.id : 'agent';
    cb(null, agentId + '-kyc-' + uniqueSuffix + path.extname(file.originalname));
  }
});

const kycFileFilter = (req, file, cb) => {
  const allowedFileTypes = /jpeg|jpg|png|webp|pdf/;
  const extname = allowedFileTypes.test(path.extname(file.originalname).toLowerCase());
  const isPdfOrImage = file.mimetype.startsWith('image/') || file.mimetype === 'application/pdf';

  if (extname && isPdfOrImage) {
    return cb(null, true);
  } else {
    cb(new Error('Only image files (JPG, PNG, WEBP) and PDF files are allowed for KYC!'), false);
  }
};

export const uploadKYCDocument = multer({
  storage: kycStorage,
  limits: { fileSize: 10 * 1024 * 1024 }, // 10MB max
  fileFilter: kycFileFilter
});

export const uploadLogo = multer({
  storage: logoStorage,
  limits: { fileSize: 2 * 1024 * 1024 },
  fileFilter: fileFilter
});

export const uploadPackageImage = multer({
  storage: packageStorage,
  limits: { fileSize: 5 * 1024 * 1024 }, // Allowed 5MB for packages
  fileFilter: fileFilter
});

// Banners
const bannerStorage = multer.diskStorage({
  destination: 'uploads/banners',
  filename: (req, file, cb) => {
    const uniqueSuffix = Date.now() + '-' + Math.round(Math.random() * 1e9);
    cb(null, req.agent.id + '-banner-' + uniqueSuffix + path.extname(file.originalname));
  }
});

export const uploadBannerImage = multer({
  storage: bannerStorage,
  limits: { fileSize: 5 * 1024 * 1024 },
  fileFilter: fileFilter
});


export default uploadLogo;
