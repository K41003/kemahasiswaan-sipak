import fs from 'fs';
import { validationResult } from 'express-validator';

export const validate = (req, res, next) => {
  const result = validationResult(req);
  if (result.isEmpty()) return next();
  if (req.file) fs.unlink(req.file.path, () => {});
  const errors = result.array().map((e) => ({ field: e.path, message: e.msg }));
  return res.status(422).json({ message: errors[0].message, errors });
};
