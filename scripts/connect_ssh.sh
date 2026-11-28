#!/bin/bash

# Script de connexion SSH au serveur Celeste
# Les détails du serveur sont dans ssh_config, à la racine du projet : un fichier local, hors de git (voir README_SSH.md)
SSH_CONFIG="$(dirname "$0")/../ssh_config"
if [ ! -f "$SSH_CONFIG" ]; then
    echo "❌ Erreur: fichier $SSH_CONFIG introuvable (voir scripts/README_SSH.md)"
    exit 1
fi

echo "🔌 Connexion au serveur Celeste..."
echo ""

# Vérifier si la clé SSH existe
if [ ! -f ~/.ssh/id_rsa ]; then
    echo "❌ Erreur: Clé SSH ~/.ssh/id_rsa introuvable"
    echo "💡 Assurez-vous que votre clé SSH est correctement configurée"
    exit 1
fi

# Vérifier les permissions de la clé SSH
if [ "$(stat -c %a ~/.ssh/id_rsa)" != "600" ]; then
    echo "⚠️  Attention: Permissions de la clé SSH incorrectes"
    echo "🔧 Correction des permissions..."
    chmod 600 ~/.ssh/id_rsa
fi

echo "✅ Connexion en cours..."
echo ""

# Se connecter au serveur
ssh -F "$SSH_CONFIG" celeste-server

echo ""
echo "👋 Déconnexion du serveur"
