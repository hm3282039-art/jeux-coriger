import jwt from 'jsonwebtoken';
import { CONFIG } from '../config.js';

export function signToken(payload) {
  return jwt.sign(payload, CONFIG.JWT_SECRET, { expiresIn: CONFIG.JWT_EXPIRES_IN });
}

export function verifyToken(token) {
  return jwt.verify(token, CONFIG.JWT_SECRET);
}
