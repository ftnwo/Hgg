README — ContractorBot Mobile Starter (v2025-09-25)

Contenu:
- index_mobile.html -> Ouvre ce fichier sur ton téléphone (iOS/Android)
- contractorbot.js  -> Bundle production, à garder dans le même dossier
- contractorbot_all_in_one.html -> Version "tout-en-un" (HTML unique)
- Mode_emploi_ContractorBot.html -> Mode d'emploi complet

Instructions rapide (mobile):
1) Place tous les fichiers dans le même dossier (ex: Téléchargements).
2) Ouvre index_mobile.html (iPhone: app Fichiers -> Safari ; Android: Mes fichiers -> Chrome).
3) Assure-toi d'avoir Internet (React/ReactDOM sont chargés depuis CDN).
4) Si la page reste blanche, vérifie que contractorbot.js est bien dans le même dossier.

Intégration site client (copier-coller):
<div id="contractorbot"></div>
<script src="https://unpkg.com/react@18/umd/react.production.min.js"></script>
<script src="https://unpkg.com/react-dom@18/umd/react-dom.production.min.js"></script>
<script src="/assets/contractorbot.js"></script>
<script> ContractorBot.mount('#contractorbot', { mode: 'widget' }); </script>
