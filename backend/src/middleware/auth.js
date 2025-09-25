const jwt = require('jsonwebtoken');
const { User } = require('../models');
const { logger } = require('../utils/logger');

// Générer un token JWT
const generateToken = (userId) => {
  return jwt.sign(
    { userId }, 
    process.env.JWT_SECRET || 'votre-cle-secrete-jwt-tres-longue-et-securisee',
    { 
      expiresIn: process.env.JWT_EXPIRE || '30d',
      issuer: 'overwork-api'
    }
  );
};

// Middleware pour vérifier le token JWT
const authenticateToken = async (req, res, next) => {
  try {
    // Récupérer le token depuis l'en-tête Authorization
    const authHeader = req.headers.authorization;
    const token = authHeader && authHeader.startsWith('Bearer ') 
      ? authHeader.substring(7) 
      : null;

    if (!token) {
      return res.status(401).json({
        success: false,
        error: 'Token d\'accès requis'
      });
    }

    // Vérifier et décoder le token
    const decoded = jwt.verify(token, process.env.JWT_SECRET || 'votre-cle-secrete-jwt-tres-longue-et-securisee');
    
    // Récupérer l'utilisateur depuis la base de données
    const user = await User.findById(decoded.userId).select('-password');
    
    if (!user) {
      return res.status(401).json({
        success: false,
        error: 'Token invalide - utilisateur introuvable'
      });
    }

    if (!user.isActive) {
      return res.status(401).json({
        success: false,
        error: 'Compte désactivé'
      });
    }

    // Ajouter l'utilisateur à la requête
    req.user = user;
    next();

  } catch (error) {
    logger.error('Erreur authentification JWT:', error);

    if (error.name === 'JsonWebTokenError') {
      return res.status(401).json({
        success: false,
        error: 'Token invalide'
      });
    }

    if (error.name === 'TokenExpiredError') {
      return res.status(401).json({
        success: false,
        error: 'Token expiré'
      });
    }

    return res.status(500).json({
      success: false,
      error: 'Erreur d\'authentification'
    });
  }
};

// Middleware pour vérifier les rôles
const requireRole = (...roles) => {
  return (req, res, next) => {
    if (!req.user) {
      return res.status(401).json({
        success: false,
        error: 'Authentification requise'
      });
    }

    if (!roles.includes(req.user.role)) {
      return res.status(403).json({
        success: false,
        error: 'Accès refusé - privilèges insuffisants'
      });
    }

    next();
  };
};

// Middleware pour vérifier que l'utilisateur modifie ses propres données
const requireOwnership = (req, res, next) => {
  const resourceUserId = req.params.userId || req.body.userId || req.params.id;
  
  if (!req.user) {
    return res.status(401).json({
      success: false,
      error: 'Authentification requise'
    });
  }

  // Admin peut tout modifier
  if (req.user.role === 'admin') {
    return next();
  }

  // Utilisateur peut modifier ses propres données
  if (req.user._id.toString() === resourceUserId) {
    return next();
  }

  return res.status(403).json({
    success: false,
    error: 'Accès refusé - vous ne pouvez modifier que vos propres données'
  });
};

// Middleware optionnel - n'échoue pas si pas de token
const optionalAuth = async (req, res, next) => {
  try {
    const authHeader = req.headers.authorization;
    const token = authHeader && authHeader.startsWith('Bearer ') 
      ? authHeader.substring(7) 
      : null;

    if (!token) {
      req.user = null;
      return next();
    }

    const decoded = jwt.verify(token, process.env.JWT_SECRET || 'votre-cle-secrete-jwt-tres-longue-et-securisee');
    const user = await User.findById(decoded.userId).select('-password');
    
    if (user && user.isActive) {
      req.user = user;
    } else {
      req.user = null;
    }

    next();
  } catch (error) {
    // En cas d'erreur, on continue sans utilisateur
    req.user = null;
    next();
  }
};

module.exports = {
  generateToken,
  authenticateToken,
  requireRole,
  requireOwnership,
  optionalAuth
};
