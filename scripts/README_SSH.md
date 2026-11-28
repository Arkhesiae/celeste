# 🔌 Connexion SSH au Serveur Celeste

Ce dossier contient les scripts pour se connecter au serveur via SSH.

## 📋 Prérequis

1. **Clé SSH** : Assurez-vous d'avoir une clé SSH dans `~/.ssh/id_rsa`
2. **OpenSSH** : Client SSH installé sur votre système
3. **Configuration** : un fichier `ssh_config` à la racine du projet, local et hors de git (modèle ci-dessous)

## 🚀 Utilisation

### Avec npm (recommandé)

```bash
# Connexion SSH (PowerShell)
npm run ssh:connect

# Connexion SSH (Bash - si disponible)
npm run ssh:connect:bash

# Installer OpenSSH sur Windows
npm run ssh:install

# Vérifier le statut OpenSSH
npm run ssh:status
```

### Directement

```bash
# PowerShell
powershell -ExecutionPolicy Bypass -File scripts/connect_ssh.ps1

# Bash
bash scripts/connect_ssh.sh

# SSH direct (depuis la racine du projet)
ssh -F ssh_config celeste-server
```

## ⚙️ Configuration

Le fichier `ssh_config` n'est pas dans git : créez-le à la racine du projet à partir de ce modèle, avec les valeurs obtenues auprès de la personne qui administre le serveur. Ne les écrivez dans aucun fichier suivi.

```
Host celeste-server
    HostName <adresse-du-serveur>
    User <utilisateur>
    # IdentityFile ~/.ssh/<votre-cle>   (seulement si SSH ne trouve pas votre clé tout seul)
```

N'ajoutez pas `StrictHostKeyChecking no` : à la première connexion, SSH demande de confirmer l'empreinte du serveur (à comparer avec celle communiquée par la personne qui l'administre), puis refuse la connexion si elle change.

## 🔧 Dépannage

### Erreur "Clé SSH introuvable"
- Vérifiez que votre clé SSH existe dans `~/.ssh/id_rsa`
- Assurez-vous que les permissions sont correctes (600)

### Erreur "OpenSSH non installé"
- Exécutez : `npm run ssh:install`
- Ou manuellement : `Add-WindowsCapability -Online -Name OpenSSH.Client~~~~0.0.1.0`

### Problèmes de connexion
- Vérifiez votre connexion internet
- Assurez-vous que le serveur est accessible
- Vérifiez que votre clé SSH est autorisée sur le serveur

## 📱 Informations du serveur

- **Adresse et utilisateur** : dans votre `ssh_config` local
- **Port** : 22 (par défaut)
- **Nom d'hôte** : celeste-server

## 🛡️ Sécurité

- Ne partagez jamais votre clé SSH privée
- Utilisez des clés SSH fortes (RSA 4096 bits recommandé)
- Désactivez l'authentification par mot de passe si possible
- Gardez votre clé SSH sécurisée avec des permissions 600
