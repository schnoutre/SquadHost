const path = require('path');

/**
 * Noms de fichiers traduits en français clair
 */
const FILE_FRIENDLY_NAMES = {
  // Eco (36 fichiers)
  'difficulty.eco': 'Difficulté, Récolte, XP & Météorite',
  'network.eco': 'Réseau, Nom, Mot de passe & Places',
  'worldgenerator.eco': 'Génération, Biomes & Taille du Monde',
  'ecosim.eco': 'Écologie, Plantes, Animaux & Pollution',
  'economy.eco': 'Économie, Magasins & Monnaie',
  'balance.eco': 'Équilibrage des Recettes & Objets',
  'weather.eco': 'Météo, Pluie & Climat',
  'sleep.eco': 'Sommeil & Accélération du Temps',
  'exhaustion.eco': 'Fatigue & Limite de Temps de Jeu',
  'pause.eco': 'Pause Automatique quand Serveur Vide',
  'civics.eco': 'Lois, Gouvernement & Élections',
  'settlements.eco': 'Villes, Villages & Territoires',
  'storage.eco': 'Stockage, Coffres & Sauvegarde Monde',
  'users.eco': 'Admins, Liste Blanche & Joueurs',
  'backup.eco': 'Sauvegardes Internes Eco',
  'voice.eco': 'Chat Vocal Intégré',
  'world.eco': 'Règles du Monde, Physique & Éboulements',
  'worldobjects.eco': 'Objets, Machines & Énergie',
  'rooms.eco': 'Pièces, Maisons & Bonus de Logement',
  'reputation.eco': 'Réputation entre Joueurs',
  'maintenance.eco': 'Maintenance, Redémarrage & Mises à jour',
  'performance.eco': 'Performances, Processeur & Fluidité',
  'initialspawn.eco': 'Point d’Apparition de Départ',
  'features.eco': 'Fonctionnalités & Succès du Jeu',
  'profanity.eco': 'Filtre de Chat & Modération',
  'holiday.eco': 'Événements Saisonniers',
  'localization.eco': 'Langue du Serveur',
  'memory.eco': 'Mémoire RAM & Optimisation',
  'modkit.eco': 'Modding & Mod.io',
  'specieslayeredcatch.eco': 'Pêche & Espèces Aquatiques',
  'stats.eco': 'Statistiques & Journaux',
  'strangeworlds.eco': 'Mondes Étranges & Achats',
  'twitch.eco': 'Intégration Twitch',
  'usertextures.eco': 'Images, Photos & Avatars',
  'devsection.eco': 'Options Développeur (Avancé)',
  // Autres grands jeux
  'server.properties': 'Paramètres Principaux du Serveur',
  'palworldsettings.ini': 'Réglages Complets Palworld (XP, Récolte, Pals)',
  'gameusersettings.ini': 'Réglages Serveur ARK (Récolte, Taming, XP)',
  'game.ini': 'Réglages Avancés du Jeu (ARK / Unreal)',
  'serverconfig.xml': 'Configuration Complète 7 Days to Die',
  'serverhostsettings.json': 'Hôte & Réseau V Rising',
  'servergamesettings.json': 'Règles de Partie V Rising (Loot, Piles, Craft)',
  'enshrouded_server.json': 'Configuration Enshrouded',
  'serverconfig.txt': 'Configuration Terraria',
  'servertest.ini': 'Configuration Project Zomboid',
  'server.cfg': 'Configuration Serveur Source / CS2 / GMod',
};

/**
 * Menus déroulants traduits en français pour tous les paramètres à choix multiples !
 */
const ENUM_OPTIONS = {
  CollaborationLevel: [
    { value: 'NoCollaboration', label: 'Aucune (Solo / Chill — chacun apprend tout)' },
    { value: 'LowCollaboration', label: 'Faible (Petit groupe 2–5 potes)' },
    { value: 'MediumCollaboration', label: 'Moyenne (Groupe 5–10 potes)' },
    { value: 'HighCollaboration', label: 'Élevée (Gros groupe spécialisé)' },
  ],
  GameSpeed: [
    { value: 'VerySlow', label: 'Très lente' },
    { value: 'Slow', label: 'Lente' },
    { value: 'Normal', label: 'Normale' },
    { value: 'Fast', label: 'Rapide (x1.5)' },
    { value: 'VeryFast', label: 'Très rapide (x2)' },
  ],
  AnimalBehavior: [
    { value: 'None', label: 'Pacifiques (n’attaquent jamais)' },
    { value: 'DefensiveOnly', label: 'Défensifs (ripostent seulement si attaqués)' },
    { value: 'AttackNormally', label: 'Normal (prédateurs actifs)' },
  ],
  SimulationLevel: [
    { value: 'Low', label: 'Faible (léger pour le PC)' },
    { value: 'Normal', label: 'Normale' },
    { value: 'High', label: 'Élevée (très réaliste)' },
  ],
  StructuralIntegrityPreset: [
    { value: 'Disabled', label: 'Désactivée (constructions flottantes autorisées)' },
    { value: 'Low', label: 'Souple (peu d’effondrements)' },
    { value: 'Normal', label: 'Normale' },
    { value: 'Custom', label: 'Personnalisée' },
  ],
  EndgameCraftCost: [
    { value: 'Reduced', label: 'Réduit (plus facile)' },
    { value: 'Normal', label: 'Normal' },
    { value: 'Increased', label: 'Augmenté (plus dur)' },
  ],
  SkillbookCraftCost: [
    { value: 'Reduced', label: 'Réduit (plus facile)' },
    { value: 'Normal', label: 'Normal' },
    { value: 'Increased', label: 'Augmenté (plus dur)' },
  ],
  MapSizePreset: [
    { value: 'VerySmall', label: 'Très petite (48×48 — ultra fluide)' },
    { value: 'Small', label: 'Petite (72×72 — idéal 2–8 potes)' },
    { value: 'Medium', label: 'Moyenne (100×100)' },
    { value: 'Large', label: 'Grande (140×140)' },
    { value: 'Custom', label: 'Personnalisée' },
  ],
  DeathPenalty: [
    { value: 'None', label: 'Aucune (ne rien perdre)' },
    { value: 'Item', label: 'Objets seulement (garde l’équipement)' },
    { value: 'ItemAndEquipment', label: 'Objets et équipement' },
    { value: 'All', label: 'Tout perdre (y compris Pals)' },
  ],
  gamemode: [
    { value: 'survival', label: 'Survie' },
    { value: 'creative', label: 'Créatif' },
    { value: 'adventure', label: 'Aventure' },
    { value: 'spectator', label: 'Spectateur' },
  ],
  difficulty: [
    { value: 'peaceful', label: 'Paisible (sans monstres)' },
    { value: 'easy', label: 'Facile' },
    { value: 'normal', label: 'Normale' },
    { value: 'hard', label: 'Difficile' },
  ],
};

/**
 * Sections traduites en français
 */
const SECTION_TRANSLATIONS = {
  GameSettings: 'Réglages principaux de la partie',
  AdvancedGameSettings: 'Réglages avancés (Récolte, Craft, XP, Piles)',
  SwimSpeed: 'Vitesse de nage',
  CalorieConsumptionRate: 'Consommation de calories (Faim)',
  Dimensions: 'Dimensions de la planète',
  HeightmapModule: 'Relief & Biomes du monde',
  Source: 'Génération du terrain',
  Config: 'Paramètres de génération',
  LandPercentRange: 'Pourcentage de terres émergées',
  NumContinentsRange: 'Nombre de continents',
  NumSmallIslandsRange: 'Nombre de petites îles',
  ServerSettings: 'Paramètres du serveur',
  SessionSettings: 'Paramètres de session',
};

/**
 * Dictionnaire français encyclopédique des paramètres (Eco, Minecraft, Palworld, ARK, 7DTD, V Rising, Zomboid...)
 */
const PARAM_TRANSLATIONS = {
  // === ECO : DIFFICULTÉ, RÉCOLTE, CRAFT, XP, MÉTÉORITE ===
  DesiredNumberOfPlayers: { label: 'Nombre de joueurs prévu', desc: 'Adapte automatiquement l’équilibrage du monde à votre groupe.' },
  HoursPlayedPerDay: { label: 'Temps de jeu moyen par jour (heures)', desc: 'Aide le jeu à calibrer la vitesse de progression.' },
  CollaborationLevel: { label: 'Niveau de collaboration', desc: 'Règle la facilité à apprendre plusieurs métiers seul ou en équipe.' },
  GameSpeed: { label: 'Vitesse globale de la partie', desc: 'Accélère ou ralentit toute la progression.' },
  AnimalBehavior: { label: 'Comportement des animaux sauvages', desc: 'Pacifiques, normaux ou agressifs.' },
  SimulationLevel: { label: 'Précision de la simulation écologique', desc: 'Niveau de détail des plantes, animaux et pollution.' },
  ExhaustionEnabled: { label: 'Activer la fatigue journalière', desc: 'Désactive-le pour pouvoir jouer autant d’heures que tu veux par jour.' },
  HasMeteor: { label: 'Activer la météorite', desc: 'Si activé, vous devez détruire la météorite avant son impact.' },
  AllowFriendsToJoin: { label: 'Autoriser les amis Steam à rejoindre', desc: 'Permet à tes potes de se connecter facilement.' },
  GenerateRandomWorld: { label: 'Générer une nouvelle planète aléatoire', desc: 'Crée une carte unique à la génération.' },
  StructuralIntegrityPreset: { label: 'Physique d’effondrement des bâtiments', desc: 'Règle la solidité nécessaire pour éviter qu’un toit s’écroule.' },
  MeteorImpactInDays: { label: 'Jours avant l’impact de la météorite', desc: 'Nombre de jours réels avant la chute de la météorite.' },
  MaxProfessionsPerCitizen: { label: 'Nombre max de métiers par joueur', desc: 'Limite de professions qu’une même personne peut apprendre.' },
  MaxSpecialtiesPerCitizen: { label: 'Nombre max de spécialités par joueur', desc: 'Limite totale de spécialités par joueur.' },
  SkillCostMultiplier: { label: 'Coût des compétences (Vitesse d’XP)', desc: '0.25 = XP x4, 0.5 = XP x2, 1.0 = normal.' },
  CostPerAdditionalSpecialty: { label: 'Surcoût par spécialité supplémentaire', desc: '0 = aucun surcoût quand tu prends plusieurs métiers.' },
  CraftResourceMultiplier: { label: 'Coût en ressources des crafts', desc: '0.5 = 2x moins cher à fabriquer, 1.0 = normal.' },
  CraftTimeMultiplier: { label: 'Temps de fabrication (Craft)', desc: '0.25 = 4x plus rapide, 0.5 = 2x plus rapide, 1.0 = normal.' },
  ClaimStakesGrantedUponSkillscrollConsumed: { label: 'Poteaux de terrain offerts par métier', desc: 'Terrains gratuits donnés en apprenant une compétence.' },
  ClaimPapersGrantedUponSkillscrollConsumed: { label: 'Titres de propriété offerts par métier', desc: 'Parcelles supplémentaires offertes.' },
  CanAbandonSpecialties: { label: 'Autoriser à changer de spécialité', desc: 'Permet d’oublier un métier pour en choisir un autre.' },
  AreaBonusRequiresProfessionCitizens: { label: 'Bonus de zone réservé aux professionnels', desc: 'Demande des citoyens du métier pour activer le bonus de zone.' },
  AreaBonusMinProfessionCitizens: { label: 'Nombre min. de citoyens pour le bonus de zone', desc: 'Minimum de joueurs requis dans la zone.' },
  SpecialtyRefundPercentage: { label: 'Remboursement d’étoiles si changement de métier (%)', desc: 'Pourcentage d’XP/étoiles récupéré si tu abandonnes une spécialité.' },
  GainCharacterExperienceWithSpecialtyExperience: { label: 'Bonus d’XP personnage via l’XP métier', desc: 'Ajoute de l’XP globale quand tu travailles dans ton métier.' },
  StackSizeMultiplier: { label: 'Taille des piles (inventaire & coffres)', desc: '2 = piles doublées, 5 = x5, 10 = piles géantes !' },
  WeightMultiplier: { label: 'Poids des objets portés', desc: '0.25 = ultra léger, 0.5 = moitié moins lourd, 1.0 = normal.' },
  FuelEfficiencyMultiplier: { label: 'Durée du carburant (bois, charbon, essence)', desc: '2.0 = le carburant brûle 2x plus longtemps.' },
  GrowthRateMultiplier: { label: 'Vitesse de pousse & récolte (plantes & arbres)', desc: '2.0 = pousse 2x plus vite, 5.0 = récoltes turbo !' },
  ConnectionRangeMultiplier: { label: 'Portée de liaison entre établis et coffres', desc: 'Augmente la distance à laquelle les tables piochent dans tes coffres.' },
  ShelfLifeMultiplier: { label: 'Durée de conservation de la nourriture', desc: '3.0 = la nourriture pourrit 3x moins vite.' },
  AllowDeepOceanBuilding: { label: 'Autoriser la construction en océan profond', desc: 'Permet de bâtir des plateformes loin en mer.' },
  RequireSkillsToReplaceParts: { label: 'Compétence requise pour réparer les véhicules', desc: 'Désactive pour que tout le monde puisse réparer les véhicules.' },
  BrokenPartsWillDisableVehicles: { label: 'Panne immobilise les véhicules', desc: 'Si désactivé, un véhicule abîmé continue de rouler.' },
  AnimalUnprovokedAttackFrequencyMultiplier: { label: 'Fréquence d’attaque spontanée des animaux', desc: '0 = les animaux ne t’attaquent jamais sans raison.' },
  EndgameCraftCost: { label: 'Coût des crafts de fin de jeu (Laser)', desc: 'Règle la difficulté pour construire le laser anti-météorite.' },
  SkillbookCraftCost: { label: 'Coût de fabrication des livres de métier', desc: 'Coût pour crafter les parchemins et livres de compétences.' },
  PlayerCanDrownWhenSwimming: { label: 'Noyade possible en nageant', desc: 'Désactive pour ne jamais te noyer dans l’eau.' },
  Ocean: { label: 'En océan (bord de mer)', desc: 'Valeur appliquée en mer peu profonde.' },
  DeepOcean: { label: 'En océan profond', desc: 'Valeur appliquée au grand large.' },
  CalorieMultiplierOnMove: { label: 'Calories brûlées en marchant / courant', desc: 'Plus c’est bas, moins tu as vite faim.' },
  AllowOvereating: { label: 'Autoriser à manger au-delà du maximum', desc: 'Permet de manger même l’estomac plein.' },
  FoodTastinessMultiplierEnabled: { label: 'Bonus selon le goût des plats', desc: 'Donne plus d’XP quand tu manges tes plats préférés.' },
  FoodVarietyMultiplierEnabled: { label: 'Bonus de variété alimentaire', desc: 'Donne plus d’XP quand tu varies tes repas.' },
  FreshnessTimeMinutesRawFood: { label: 'Conservation nourriture crue (minutes)', desc: 'Durée avant que les aliments crus ne périment.' },
  FreshnessTimeMinutesPreparedFood: { label: 'Conservation plats cuisinés (minutes)', desc: 'Durée avant que les plats cuisinés ne périment.' },
  BaseSkillGainRate: { label: 'Vitesse de base du gain de compétences', desc: 'Multiplie la vitesse à laquelle tu gagnes des points d’XP.' },
  ToolRepairPenalty: { label: 'Coût de réparation des outils', desc: 'Pourcentage de ressources consommées lors d’une réparation.' },
  CraftGarbageRatio: { label: 'Quantité de déchets produits par les crafts', desc: '0 = aucun déchet polluant en fabriquant des objets !' },

  // === ECO : MONDE, BIOMES, POLLUTION, MÉTÉO, SOMMEIL ===
  MapSizePreset: { label: 'Taille de la planète', desc: 'Small (72×72) est parfait pour 2 à 8 joueurs.' },
  WorldWidth: { label: 'Largeur de la planète', desc: 'Largeur de la carte lors de la création du monde.' },
  WorldLength: { label: 'Longueur de la planète', desc: 'Longueur de la carte lors de la création du monde.' },
  WaterLevel: { label: 'Niveau de la mer', desc: 'Hauteur moyenne de l’eau sur la planète.' },
  MaxGenerationHeight: { label: 'Hauteur maximale des montagnes', desc: 'Altitude maximale générée naturellement.' },
  MaxBuildHeight: { label: 'Hauteur maximale de construction', desc: 'Altitude maximale où tu peux poser des blocs.' },
  Seed: { label: 'Graine du monde (Seed)', desc: '0 = carte aléatoire, ou un chiffre précis pour reproduire une carte.' },
  InitialOxygenPercent: { label: 'Pourcentage d’oxygène au départ (%)', desc: 'Composition initiale de l’air.' },
  InitialNitrogenPercent: { label: 'Pourcentage d’azote au départ (%)', desc: 'Composition initiale de l’air.' },
  InitialCO2Percent: { label: 'Pourcentage de CO2 au départ (%)', desc: 'Taux initial de CO2 dans l’atmosphère.' },
  PollutionMultiplier: { label: 'Multiplicateur de pollution', desc: '0 = aucune pollution, 0.5 = moitié moins, 1 = normal.' },
  ClimateChangeMultiplier: { label: 'Vitesse du réchauffement climatique', desc: '0 = pas de dérèglement climatique.' },
  SeaLevelSimEnabled: { label: 'Activer la montée des eaux', desc: 'Désactive pour que la mer ne monte jamais.' },
  TemperatureSimEnabled: { label: 'Activer la simulation de température', desc: 'Simule le réchauffement de la planète.' },
  MaxSeaLevelRise: { label: 'Montée maximale du niveau de la mer (blocs)', desc: 'Limite maximale de montée des eaux.' },
  MaxTemperatureRise: { label: 'Hausse maximale de température (°C)', desc: 'Limite du réchauffement global.' },
  AllowFastForward: { label: 'Accélérer le temps en dormant', desc: 'Permet de dormir pour accélérer les crafts et passer la nuit.' },
  SleepTimePassMultiplier: { label: 'Vitesse du temps pendant le sommeil', desc: 'À quelle vitesse le temps passe quand tout le monde dort.' },
  Paused: { label: 'Serveur en pause au démarrage', desc: 'Laisse sur OFF pour que le jeu tourne tout de suite.' },
  UnpauseAtFirstLogin: { label: 'Sortir de pause à la 1ère connexion', desc: 'Le monde démarre dès que le premier pote se connecte.' },
  VoiceChatEnabled: { label: 'Activer le chat vocal intégré', desc: 'Permet de se parler directement en jeu.' },
  AudibleDistance: { label: 'Distance maximale du chat vocal', desc: 'Distance en mètres à laquelle on t’entend.' },
  ConversationalDistance: { label: 'Distance de voix normale', desc: 'Distance à laquelle ta voix est à 100% du volume.' },
  PublicServer: { label: 'Afficher dans la liste publique', desc: 'Laisse sur OFF pour rester privé entre potes.' },
  Password: { label: 'Mot de passe du serveur', desc: 'Vide = accès sans mot de passe.' },
  Name: { label: 'Nom du serveur', desc: 'Nom visible par tes amis.' },
  DetailedDescription: { label: 'Description détaillée', desc: 'Texte affiché dans les infos du serveur.' },
  GameServerPort: { label: 'Port principal du jeu', desc: 'Port réseau utilisé pour jouer (3000 par défaut).' },
  WebServerPort: { label: 'Port de l’interface web Eco', desc: 'Port utilisé pour la carte web et les lois (3001 par défaut).' },
  DefaultSlots: { label: 'Nombre de places maximum', desc: 'Nombre de joueurs autorisés en même temps.' },
  UPnPEnabled: { label: 'Ouverture automatique UPnP', desc: 'Ouvre le port sur la box internet automatiquement.' },
  WhitelistEnabled: { label: 'Activer la liste blanche', desc: 'Seuls les joueurs autorisés peuvent rejoindre.' },
  BackupFrequencyInHours: { label: 'Fréquence des sauvegardes internes (heures)', desc: 'Intervalle entre deux sauvegardes automatiques du jeu.' },
  SaveFrequency: { label: 'Fréquence de sauvegarde du monde (secondes)', desc: 'Enregistre régulièrement le terrain sur le disque.' },
  ExplosionCanDestroyConstructedBlocks: { label: 'Explosions détruisent les constructions', desc: 'Désactive pour protéger vos maisons contre les explosions.' },
  ExplosionCanDestroyWorldObjects: { label: 'Explosions détruisent les machines/coffres', desc: 'Désactive pour protéger vos meubles et coffres.' },
  DesertWeight: { label: 'Proportion de déserts', desc: 'Taille relative du biome Désert.' },
  WarmForestWeight: { label: 'Proportion de forêts tempérées', desc: 'Taille relative des forêts chaudes.' },
  CoolForestWeight: { label: 'Proportion de forêts fraîches', desc: 'Taille relative des forêts fraîches.' },
  TaigaWeight: { label: 'Proportion de taïga', desc: 'Taille relative des forêts de sapins.' },
  TundraWeight: { label: 'Proportion de toundra', desc: 'Taille relative des plaines glacées.' },
  IceWeight: { label: 'Proportion de glaciers', desc: 'Taille relative des zones de glace.' },
  RainforestWeight: { label: 'Proportion de jungle tropicale', desc: 'Taille relative de la forêt tropicale.' },
  WetlandWeight: { label: 'Proportion de marécages', desc: 'Taille relative des zones humides.' },
  SteppeWeight: { label: 'Proportion de steppes / prairies', desc: 'Taille relative des grandes plaines.' },
  HighDesertWeight: { label: 'Proportion de hauts déserts', desc: 'Taille relative des plateaux désertiques.' },
  CoastlineSize: { label: 'Largeur des plages / côtes', desc: 'Taille du littoral autour des continents.' },
  ShallowOceanSize: { label: 'Taille des mers peu profondes', desc: 'Étendue des zones côtières peu profondes.' },

  // === MINECRAFT ===
  motd: { label: 'Message d’accueil (MOTD)', desc: 'Affiché sous le nom du serveur dans la liste Minecraft.' },
  'server-port': { label: 'Port réseau du serveur', desc: '25565 par défaut.' },
  'max-players': { label: 'Joueurs maximum', desc: 'Places disponibles sur le serveur.' },
  gamemode: { label: 'Mode de jeu par défaut', desc: 'Survie, Créatif ou Aventure.' },
  difficulty: { label: 'Difficulté', desc: 'Paisible, Facile, Normale ou Difficile.' },
  pvp: { label: 'Combat entre joueurs (PvP)', desc: 'Autorise ou bloque les coups entre potes.' },
  'online-mode': { label: 'Comptes officiels uniquement', desc: 'Mets sur OFF pour accepter les comptes hors-ligne.' },
  'white-list': { label: 'Liste blanche (uniquement mes potes)', desc: 'Bloque les inconnus.' },
  'enforce-whitelist': { label: 'Appliquer strictement la liste blanche', desc: 'Exclut immédiatement les joueurs non inscrits.' },
  'level-seed': { label: 'Graine du monde (Seed)', desc: 'Code de génération de la map.' },
  'view-distance': { label: 'Distance de vue (chunks)', desc: '10 = très fluide, 16 = vue lointaine.' },
  'simulation-distance': { label: 'Distance de simulation (chunks)', desc: 'Zone active autour de chaque joueur.' },
  'spawn-monsters': { label: 'Apparition des monstres', desc: 'Zombies, squelettes, creepers…' },
  'spawn-animals': { label: 'Apparition des animaux', desc: 'Animaux passifs dans le monde.' },
  'spawn-npcs': { label: 'Apparition des villageois', desc: 'Villages et PNJ.' },
  'allow-nether': { label: 'Autoriser le Nether', desc: 'Portails vers le Nether actifs.' },
  'allow-flight': { label: 'Autoriser le vol (mods / jetpacks)', desc: 'Évite d’être exclu si tu utilises un mod de vol.' },
  'enable-command-block': { label: 'Autoriser les blocs de commande', desc: 'Utile pour les cartes aventure.' },
  hardcore: { label: 'Mode Hardcore (1 seule vie)', desc: 'Mort définitive.' },
  'spawn-protection': { label: 'Protection autour du spawn (blocs)', desc: '0 = tes potes peuvent construire partout dès le spawn.' },

  // === PALWORLD (TOUTES LES CLÉS MAJEURES) ===
  ExpRate: { label: 'Multiplicateur d’XP', desc: '2.0 = tu gagnes 2x plus d’XP.' },
  CollectionDropRate: { label: 'Multiplicateur de récolte', desc: '2.0 = 2x plus de bois, pierre, minerais.' },
  CollectionObjectHpRate: { label: 'Solidité des arbres et rochers', desc: '0.5 = tu casses les rochers et arbres 2x plus vite !' },
  CollectionObjectRespawnSpeedRate: { label: 'Vitesse de réapparition des ressources', desc: '0.5 = les minerais repoussent 2x plus vite.' },
  EnemyDropItemRate: { label: 'Quantité de butin des ennemis / Pals', desc: '2.0 = double loot sur les Pals battus.' },
  PalCaptureRate: { label: 'Taux de capture des Pals', desc: '2.0 = capture 2x plus facile !' },
  PalSpawnNumRate: { label: 'Quantité de Pals sauvages', desc: '2.0 = 2x plus de Pals sur la carte.' },
  PalDamageRateAttack: { label: 'Dégâts infligés par les Pals', desc: 'Puissance d’attaque des Pals.' },
  PalDamageRateDefense: { label: 'Dégâts reçus par les Pals', desc: 'Plus c’est bas, plus les Pals résistent.' },
  PlayerDamageRateAttack: { label: 'Dégâts infligés par les joueurs', desc: '2.0 = tu fais 2x plus mal !' },
  PlayerDamageRateDefense: { label: 'Dégâts reçus par les joueurs', desc: '0.5 = tu prends moitié moins de dégâts.' },
  PlayerStomachDecreaceRate: { label: 'Vitesse de la faim (joueurs)', desc: '0.5 = tu as 2x moins vite faim.' },
  PlayerStaminaDecreaceRate: { label: 'Consommation d’endurance (joueurs)', desc: '0.5 = tu cours et grimpes 2x plus longtemps.' },
  PlayerAutoHPRegeneRate: { label: 'Régénération de vie (joueurs)', desc: '2.0 = ta vie remonte 2x plus vite.' },
  PalEggDefaultHatchingTime: { label: 'Heures d’éclosion des gros œufs', desc: '0 = éclosion instantanée !' },
  WorkSpeedRate: { label: 'Vitesse de travail des Pals au camp', desc: '2.0 = tes Pals construisent et récoltent 2x plus vite.' },
  BuildObjectDeteriorationDamageRate: { label: 'Dégradation des bâtiments hors camp', desc: '0 = tes constructions ne s’abîment jamais.' },
  bEnableInvaderEnemy: { label: 'Activer les raids sur la base', desc: 'OFF = ta base reste toujours en paix.' },
  bEnablePlayerToPlayerDamage: { label: 'Combat entre joueurs (PvP)', desc: 'OFF = pas de dégâts entre amis.' },
  bEnableFriendlyFire: { label: 'Tir allié (Friendly Fire)', desc: 'OFF = impossible de blesser tes potes par erreur.' },
  BaseCampWorkerMaxNum: { label: 'Nombre max de Pals travailleurs par camp', desc: '15 par défaut, jusqu’à 20+.' },
  DayTimeSpeedRate: { label: 'Vitesse d’écoulement du jour', desc: '0.5 = journées 2x plus longues.' },
  NightTimeSpeedRate: { label: 'Vitesse d’écoulement de la nuit', desc: '2.0 = nuits 2x plus courtes.' },
  DeathPenalty: { label: 'Ce que tu perds à la mort', desc: 'None = tu ne perds rien !' },

  // === ARK / 7DTD / V RISING / ZOMBOID ===
  HarvestAmountMultiplier: { label: 'Multiplicateur de récolte', desc: '3 = tu récoltes 3x plus de ressources à chaque coup !' },
  TamingSpeedMultiplier: { label: 'Vitesse d’apprivoisement (Taming)', desc: '5 = apprivoise tes dinos 5x plus vite.' },
  XPMultiplier: { label: 'Multiplicateur d’XP', desc: 'Augmente la vitesse de montée de niveau.' },
  MatingIntervalMultiplier: { label: 'Délai entre accouplements (dinos)', desc: '0.5 = accouplements 2x plus fréquents.' },
  EggHatchSpeedMultiplier: { label: 'Vitesse d’éclosion des œufs', desc: '5 = les œufs éclosent 5x plus vite.' },
  BabyMatureSpeedMultiplier: { label: 'Vitesse de croissance des bébés dinos', desc: '5 = grandissent 5x plus vite.' },
  ServerPVE: { label: 'Mode PvE (Coop sans PvP)', desc: 'ON = impossible de se tuer entre potes.' },
  LootAbundance: { label: 'Abondance du loot (%)', desc: '100 = normal, 200 = double loot partout.' },
  BloodMoonFrequency: { label: 'Fréquence Lune de Sang (jours)', desc: '0 = désactivée, 7 = tous les 7 jours.' },
  GameDifficulty: { label: 'Difficulté des ennemis', desc: '0 = très facile, 2 = normal, 5 = extrême.' },
  InventoryStacksModifier: { label: 'Taille des piles (inventaire)', desc: '2 = piles x2, 5 = piles x5.' },
  DropTableModifier_General: { label: 'Multiplicateur de butin global', desc: 'Augmente le loot de tous les ennemis et coffres.' },
  MaterialYieldModifier_Global: { label: 'Multiplicateur de récolte globale', desc: 'Augmente bois, pierre, fer et plantes.' },
  TeleportBoundItems: { label: 'Bloquer téléportation avec ressources', desc: 'OFF = tu peux te téléporter avec tout ton inventaire !' },
  MaxConnectedUsers: { label: 'Nombre maximum de joueurs', desc: 'Places simultanées.' },
  PauseEmpty: { label: 'Pause quand le serveur est vide', desc: 'Le monde se met en pause quand personne ne joue.' },
  PVP: { label: 'Combat entre joueurs (PvP)', desc: 'Active ou désactive les combats entre amis.' },
};

/**
 * Dictionnaire encyclopédique de 320+ mots anglais -> français pour ne laisser AUCUN mot anglais brut
 */
const WORD_DICT = {
  accept: 'accepter', account: 'compte', accounts: 'comptes', achievement: 'succès', achievements: 'succès',
  acid: 'acide', active: 'actif', activity: 'activité', additional: 'supplémentaire', additive: 'additif',
  address: 'adresse', admin: 'admin', admins: 'admins', advanced: 'avancé', afk: 'inactif (AFK)',
  after: 'après', age: 'âge', air: 'air', all: 'tous', allow: 'autoriser', allowed: 'autorisé',
  amount: 'quantité', and: 'et', animal: 'animal', animals: 'animaux', animation: 'animation',
  annex: 'annexer', anonymous: 'anonyme', any: 'tout', approve: 'approuver', architecture: 'architecture',
  area: 'zone', art: 'art', artist: 'artiste', assembly: 'module', at: 'à', atmosphere: 'atmosphère',
  attack: 'attaque', audible: 'audible', audio: 'audio', auto: 'auto', avatar: 'avatar',
  avoidance: 'évitement', abandoned: 'abandonné',
  backend: 'moteur', background: 'arrière-plan', backup: 'sauvegarde', backups: 'sauvegardes',
  balance: 'solde', balances: 'soldes', ban: 'bannir', base: 'base', basic: 'basique',
  before: 'avant', behavior: 'comportement', between: 'entre', block: 'bloc', blocks: 'blocs',
  blueprint: 'plan', bonus: 'bonus', book: 'livre', boost: 'boost', bought: 'acheté',
  boundary: 'frontière', broken: 'cassé', budget: 'budget', buffer: 'tampon', build: 'construction',
  building: 'construction', by: 'par',
  calorie: 'calories', calories: 'calories', camera: 'caméra', camp: 'camp', can: 'autoriser',
  cap: 'plafond', capacity: 'capacité', capture: 'capture', catch: 'pêche', category: 'catégorie',
  ceiling: 'plafond', cell: 'cellule', change: 'changement', changes: 'changements', character: 'personnage',
  chat: 'chat', check: 'vérification', chemical: 'chimique', child: 'enfant', children: 'enfants',
  citizen: 'citoyen', citizens: 'citoyens', civic: 'civique', civics: 'lois', claim: 'terrain',
  claims: 'terrains', cleanup: 'nettoyage', clear: 'dégagé', climate: 'climat', co2: 'CO2',
  coastline: 'littoral', collaboration: 'collaboration', collapse: 'effondrement', collection: 'collection',
  collections: 'collections', combine: 'combiner', combat: 'combat', command: 'commande', commands: 'commandes',
  config: 'configuration', connection: 'connexion', constructed: 'construit', consumed: 'consommé',
  container: 'conteneur', continent: 'continent', continents: 'continents', contribution: 'contribution',
  convergence: 'convergence', conversational: 'conversation', cool: 'frais', cost: 'coût',
  count: 'nombre', countdown: 'compte à rebours', counted: 'compté', courses: 'plats', coverage: 'couverture',
  cpu: 'processeur (CPU)', crack: 'fissure', craft: 'craft', crafting: 'fabrication', culture: 'culture',
  cultural: 'culturel', curve: 'courbe', custom: 'personnalisé', cut: 'coupé',
  daily: 'quotidien', damage: 'dégâts', database: 'base de données', date: 'date', day: 'jour',
  days: 'jours', death: 'mort', debris: 'débris', debug: 'débogage', decay: 'dégradation',
  decoration: 'décoration', deed: 'titre de propriété', deep: 'profond', default: 'par défaut',
  deferral: 'report', degree: 'degré', degrees: 'degrés', delay: 'délai', delta: 'écart',
  demographic: 'population', desert: 'désert', deserts: 'déserts', desired: 'souhaité',
  destroy: 'détruire', detailed: 'détaillé', details: 'détails', detection: 'détection',
  difficulty: 'difficulté', dimension: 'dimension', diminishing: 'dégressif', dinner: 'repas',
  directory: 'dossier', disable: 'désactiver', disabled: 'désactivé', discord: 'Discord',
  display: 'afficher', distance: 'distance', download: 'téléchargement', drop: 'chute / butin',
  drown: 'noyade', duration: 'durée',
  early: 'anticipé', earn: 'gagner', efficiency: 'efficacité', egg: 'œuf', election: 'élection',
  elections: 'élections', elevation: 'altitude', eligible: 'éligible', empty: 'vide',
  enable: 'activer', enabled: 'activé', end: 'fin', endgame: 'fin de jeu', enemy: 'ennemi',
  enemies: 'ennemis', exact: 'exact', exception: 'erreur', exceptions: 'erreurs', exhaustion: 'fatigue',
  exit: 'fermeture', exp: 'XP', experience: 'XP', explosion: 'explosion', exponent: 'exposant',
  face: 'visage', factor: 'facteur', fade: 'atténuation', fast: 'rapide', file: 'fichier',
  files: 'fichiers', filter: 'filtre', fire: 'feu', first: 'premier', follow: 'suivre',
  food: 'nourriture', for: 'pour', forest: 'forêt', forests: 'forêts', forward: 'avance',
  foundation: 'fondation', founding: 'fondation', freecar: 'véhicule libre', frequency: 'fréquence',
  freshness: 'fraîcheur', friday: 'vendredi', friend: 'ami', friendly: 'allié', friends: 'amis',
  from: 'depuis', fuel: 'carburant', furnishing: 'décoration',
  gain: 'gain', game: 'jeu', garbage: 'déchets', gather: 'récolte', gc: 'mémoire (GC)',
  generate: 'générer', generated: 'généré', generation: 'génération', givable: 'donnable',
  give: 'donner', grace: 'grâce', granted: 'offert', ground: 'sol', grouping: 'regroupement',
  growth: 'pousse',
  hack: 'triche', halflife: 'demi-vie', harvest: 'récolte', has: 'activer', hatch: 'éclosion',
  head: 'principal', health: 'vie', heavy: 'lourd', height: 'hauteur', hide: 'masquer',
  high: 'élevé', histories: 'historiques', history: 'historique', homestead: 'propriété',
  horizontal: 'horizontal', hour: 'heure', hourly: 'horaire', hours: 'heures', housing: 'logement',
  ice: 'glace', ices: 'glaciers', icon: 'icône', image: 'image', impact: 'impact',
  in: 'en', increase: 'augmentation', index: 'index', influence: 'influence', info: 'infos',
  initial: 'initial', input: 'entrée', instant: 'instantané', integration: 'intégration',
  integrity: 'solidité', intensity: 'intensité', interval: 'intervalle', invalid: 'invalide',
  inventory: 'inventaire', ip: 'IP', island: 'île', islands: 'îles', item: 'objet', items: 'objets',
  job: 'tâche', join: 'rejoindre', journal: 'journal',
  kb: 'Ko', keep: 'garder', kg: 'kg', kick: 'exclusion',
  land: 'terre', language: 'langue', last: 'dernier', law: 'loi', laws: 'lois',
  layer: 'couche', layered: 'en couches', layers: 'couches', length: 'longueur', level: 'niveau',
  life: 'durée de vie', lifespan: 'durée de vie', limit: 'limite', list: 'liste', live: 'en direct',
  loading: 'chargement', local: 'local', location: 'position', lock: 'verrou', lodding: 'optimisation',
  log: 'journal', logging: 'journaux', login: 'connexion', logs: 'journaux', long: 'long',
  loose: 'meuble', loot: 'butin', lose: 'défaite', low: 'faible',
  m2: 'm²', maintenance: 'maintenance', map: 'carte', max: 'max', maximum: 'maximum',
  may: 'peut', message: 'message', meteor: 'météorite', meter: 'mètre', min: 'min',
  mineral: 'minéral', minimap: 'minicarte', minimum: 'minimum', minute: 'minute', minutes: 'minutes',
  mod: 'mod', mode: 'mode', model: 'modèle', modern: 'moderne', modio: 'Mod.io',
  mods: 'mods', module: 'module', monday: 'lundi', monitor: 'surveillance', monster: 'monstre',
  monsters: 'monstres', move: 'déplacement', movement: 'mouvement', ms: 'ms', mult: 'multiplicateur',
  multiple: 'multiple', multiplier: 'multiplicateur',
  name: 'nom', natural: 'naturel', nearby: 'à proximité', new: 'nouveau', night: 'nuit',
  nitrogen: 'azote', non: 'non', notification: 'notification', notify: 'notifier', num: 'nombre de',
  number: 'nombre', nutrition: 'nutrition',
  object: 'objet', objects: 'objets', occupancy: 'remplissage', ocean: 'océan', of: 'de',
  off: 'coupé', offset: 'décalage', oil: 'pétrole', on: 'sur', one: 'une', only: 'uniquement',
  option: 'option', order: 'ordre', others: 'autres', outage: 'coupure', outdoor: 'extérieur',
  outpost: 'avant-poste', output: 'sortie', overburdened: 'surchargé', overeating: 'suralimentation',
  overthrow: 'renversement', oxygen: 'oxygène',
  paid: 'payant', painted: 'peint', papers: 'titres', parallel: 'parallèle', parent: 'parent',
  parents: 'parents', parts: 'pièces', party: 'fête', parties: 'fêtes', pass: 'passage',
  password: 'mot de passe', pause: 'pause', paused: 'en pause', penalty: 'pénalité', per: 'par',
  percent: 'pourcentage', percentage: 'pourcentage', person: 'personne', photo: 'photo',
  picks: 'choix', picture: 'image', pictures: 'images', placement: 'placement', plant: 'plante',
  plants: 'plantes', play: 'jeu', player: 'joueur', players: 'joueurs', playtime: 'temps de jeu',
  plot: 'parcelle', plots: 'parcelles', point: 'point', points: 'points', pollution: 'pollution',
  pool: 'groupe', population: 'population', port: 'port', position: 'position', positive: 'positif',
  power: 'puissance', ppm: 'ppm', prepared: 'préparé', presence: 'présence', preserve: 'conserver',
  preset: 'préréglage', pressure: 'pression', prevent: 'empêcher', printer: 'imprimante',
  private: 'privé', profession: 'métier', professions: 'métiers', public: 'public',
  pull: 'récupérer', purchase: 'achat', push: 'envoyer',
  quantity: 'quantité', queue: 'file d’attente',
  radius: 'rayon', raid: 'raid', raids: 'raids', rain: 'pluie', rainforest: 'jungle',
  rainforests: 'jungles', random: 'aléatoire', range: 'portée', rate: 'taux', ratio: 'ratio',
  raw: 'cru', rcon: 'RCON', reach: 'atteindre', reason: 'raison', rebuild: 'reconstruire',
  record: 'enregistrer', records: 'entrées', recovered: 'récupérés', recurring: 'récurrent',
  reduction: 'réduction', refresh: 'rafraîchissement', refund: 'remboursement', relay: 'relais',
  remote: 'distant', removes: 'retire', removing: 'suppression', rent: 'location', repair: 'réparation',
  replace: 'remplacer', reports: 'rapports', rep: 'réputation', reputation: 'réputation',
  requests: 'requêtes', require: 'exige', required: 'requis', requires: 'exige', reserved: 'réservées',
  residential: 'résidentiel', resource: 'ressource', resources: 'ressources', rest: 'repos',
  retention: 'conservation', retroactive: 'rétroactif', return: 'rendement', review: 'vérification',
  reward: 'récompense', rise: 'hausse', rises: 'monte', river: 'rivière', rock: 'roche',
  room: 'pièce', rooms: 'pièces', runtime: 'exécution',
  salvage: 'récupération', same: 'même', saturday: 'samedi', save: 'sauvegarde', saved: 'sauvegardées',
  saving: 'sauvegarde', scale: 'échelle', scaling: 'progression', scrap: 'ferraille', scroll: 'parchemin',
  sea: 'mer', search: 'recherche', seceding: 'sécession', second: 'seconde', seconds: 'secondes',
  see: 'voir', seed: 'graine', selection: 'sélection', server: 'serveur', sets: 'modifications',
  settlement: 'ville', settlements: 'villes', shallow: 'peu profond', share: 'part', shelf: 'conservation',
  shop: 'magasin', show: 'afficher', shutdown: 'arrêt', sim: 'simulation', simulation: 'simulation',
  size: 'taille', skill: 'compétence', skillbook: 'livre de métier', skills: 'compétences',
  skillscroll: 'parchemin', sleep: 'sommeil', slot: 'place', slots: 'places', slow: 'lent',
  soil: 'terre', spawn: 'apparition', speaking: 'parler', specialty: 'spécialité', specialties: 'spécialités',
  speed: 'vitesse', spread: 'propagation', squash: 'compression', squared: 'au carré',
  stability: 'stabilité', stack: 'pile', stacks: 'piles', stage: 'étape', stakes: 'poteaux',
  star: 'étoile', stars: 'étoiles', start: 'début', starts: 'démarre', startup: 'démarrage',
  stats: 'statistiques', steam: 'Steam', steppe: 'steppe', steppes: 'steppes', stops: 's’arrête',
  storage: 'stockage', stored: 'stockés', stores: 'magasins', structural: 'structurelle',
  sub: 'sous-', subscribe: 's’abonner', subscriber: 'abonné', subscriptions: 'abonnements',
  summary: 'résumé', sunday: 'dimanche', supported: 'supporté', surfaces: 'surfaces', swim: 'nage',
  swimming: 'nage', system: 'système',
  taiga: 'taïga', taigas: 'taïgas', talent: 'talent', taming: 'apprivoisement', target: 'cible',
  tastiness: 'goût', tax: 'taxer', temperature: 'température', temperatures: 'températures',
  template: 'modèle', term: 'terme', terrace: 'terrasse', terrain: 'terrain', texture: 'texture',
  that: 'qui', this: 'ce', thread: 'processus', threshold: 'seuil', thursday: 'jeudi',
  tick: 'tick', ticks: 'ticks', tier: 'niveau', time: 'temps', to: 'pour', token: 'jeton',
  ton: 'tonne', tool: 'outil', tooltip: 'infobulle', track: 'suivre', tracking: 'suivi',
  transfer: 'transfert', tree: 'arbre', trees: 'arbres', trim: 'réduire', tuesday: 'mardi',
  tundra: 'toundra', tundras: 'toundras', twitch: 'Twitch', type: 'type',
  unfounded: 'non fondée', unity: 'Unity', unpause: 'sortir de pause', unprovoked: 'non provoquée',
  unremoved: 'non retirés', unstuck: 'déblocage', unsupported: 'non soutenu', update: 'mise à jour',
  updates: 'mises à jour', upload: 'envoi', upon: 'lors de', upnp: 'UPnP', url: 'lien URL',
  use: 'utiliser', user: 'utilisateur', users: 'joueurs', using: 'utilisation',
  value: 'valeur', variety: 'variété', vehicle: 'véhicule', vehicles: 'véhicules', verbose: 'détaillé',
  version: 'version', voice: 'voix', volume: 'volume', vote: 'vote', voted: 'voté',
  voters: 'votants', voting: 'vote',
  wall: 'mur', warm: 'chaud', waste: 'déchets', water: 'eau', weather: 'météo',
  web: 'web', wednesday: 'mercredi', weekly: 'hebdomadaire', weigh: 'pèsent', weight: 'poids',
  well: 'en bien', wetland: 'marécage', wetlands: 'marécages', when: 'quand', where: 'où',
  whitelist: 'liste blanche', width: 'largeur', will: 'va', win: 'victoire', window: 'fenêtre',
  windows: 'fenêtres', with: 'avec', without: 'sans', work: 'travail', world: 'monde',
  x: 'Position X', y: 'Position Y', z: 'Position Z',
  zombie: 'zombie', zombies: 'zombies',
};

function getFriendlyFileName(relPath) {
  const base = path.basename(relPath).replace(/\.template$/i, '').toLowerCase();
  if (FILE_FRIENDLY_NAMES[base]) {
    return `${FILE_FRIENDLY_NAMES[base]} (${path.basename(relPath).replace(/\.template$/i, '')})`;
  }
  return path.basename(relPath).replace(/\.template$/i, '');
}

function translateSectionName(sectionStr) {
  if (!sectionStr) return 'Général';
  return sectionStr
    .split(' › ')
    .map((part) => SECTION_TRANSLATIONS[part] || translateKeyToFrench(part).label)
    .join(' › ');
}

function translateKeyToFrench(rawKey, sectionPath = '') {
  if (PARAM_TRANSLATIONS[rawKey]) {
    return PARAM_TRANSLATIONS[rawKey];
  }
  const lower = rawKey.toLowerCase();
  for (const [k, v] of Object.entries(PARAM_TRANSLATIONS)) {
    if (k.toLowerCase() === lower) return v;
  }

  // Découpage intelligent CamelCase / acronymes (CO2, IP, CPU, AFK, KB, MS, URL, GC) / snake_case
  const words = rawKey
    .replace(/([A-Z]+)([A-Z][a-z])/g, '$1 $2')
    .replace(/([a-z0-9])([A-Z])/g, '$1 $2')
    .replace(/CO 2/g, 'CO2')
    .replace(/[_\-.]+/g, ' ')
    .trim()
    .split(/\s+/)
    .filter(Boolean);

  const translated = words.map((w) => {
    const lw = w.toLowerCase();
    return WORD_DICT[lw] || w;
  });

  const sentence = translated.join(' ').replace(/\s+/g, ' ').trim();
  const label = sentence.charAt(0).toUpperCase() + sentence.slice(1);
  return {
    label,
    desc: sectionPath ? `Catégorie : ${translateSectionName(sectionPath)}` : 'Paramètre du jeu',
  };
}

function getEnumOptionsForKey(key) {
  if (ENUM_OPTIONS[key]) return ENUM_OPTIONS[key];
  const lower = key.toLowerCase();
  for (const [k, v] of Object.entries(ENUM_OPTIONS)) {
    if (k.toLowerCase() === lower) return v;
  }
  return null;
}

function flattenJsonToFields(obj, prefix = [], out = [], depth = 0) {
  if (!obj || typeof obj !== 'object' || depth > 5 || out.length > 260) return out;
  if (Array.isArray(obj)) return out;

  for (const [key, val] of Object.entries(obj)) {
    if (key.startsWith('$')) continue;
    const nextPath = [...prefix, key];
    if (val === null || val === undefined) continue;

    const sectionRaw = prefix.join(' › ');
    const sectionFr = translateSectionName(sectionRaw);

    if (typeof val === 'boolean') {
      const tr = translateKeyToFrench(key, sectionRaw);
      out.push({
        path: nextPath.join('.'),
        key,
        section: sectionFr,
        type: 'boolean',
        value: val,
        label: tr.label,
        desc: tr.desc,
      });
    } else if (typeof val === 'number') {
      const tr = translateKeyToFrench(key, sectionRaw);
      out.push({
        path: nextPath.join('.'),
        key,
        section: sectionFr,
        type: 'number',
        value: val,
        label: tr.label,
        desc: tr.desc,
      });
    } else if (typeof val === 'string') {
      const tr = translateKeyToFrench(key, sectionRaw);
      const options = getEnumOptionsForKey(key);
      out.push({
        path: nextPath.join('.'),
        key,
        section: sectionFr,
        type: options ? 'select' : 'string',
        options: options || undefined,
        value: val,
        label: tr.label,
        desc: tr.desc,
      });
    } else if (typeof val === 'object' && !Array.isArray(val)) {
      flattenJsonToFields(val, nextPath, out, depth + 1);
    }
  }
  return out;
}

function setNestedValue(obj, dotPath, newValue) {
  const parts = dotPath.split('.');
  let cur = obj;
  for (let i = 0; i < parts.length - 1; i++) {
    if (cur[parts[i]] === undefined || typeof cur[parts[i]] !== 'object') {
      cur[parts[i]] = {};
    }
    cur = cur[parts[i]];
  }
  cur[parts[parts.length - 1]] = newValue;
}

function parseKeyValueFile(content) {
  const fields = [];
  const lines = content.split(/\r?\n/);
  let currentSection = 'Général';

  for (let i = 0; i < lines.length; i++) {
    const raw = lines[i].trim();
    if (!raw || raw.startsWith('#') || raw.startsWith(';') || raw.startsWith('//')) continue;

    const secMatch = raw.match(/^\[(.+)\]$/);
    if (secMatch) {
      currentSection = translateSectionName(secMatch[1].trim());
      continue;
    }

    if (/^OptionSettings=\((.+)\)$/i.test(raw)) {
      const inner = raw.replace(/^OptionSettings=\(/i, '').replace(/\)$/, '');
      const pairs = inner.match(/([A-Za-z0-9_]+)=("[^"]*"|[^,]+)/g) || [];
      for (const pair of pairs) {
        const eq = pair.indexOf('=');
        const k = pair.slice(0, eq).trim();
        const vRaw = pair.slice(eq + 1).trim();
        const parsed = parseScalar(vRaw.replace(/^"|"$/g, ''));
        const tr = translateKeyToFrench(k, 'Réglages Palworld');
        const options = getEnumOptionsForKey(k);
        fields.push({
          path: `PALWORLD::${k}`,
          key: k,
          section: 'Réglages Palworld',
          type: options ? 'select' : parsed.type,
          options: options || undefined,
          value: parsed.value,
          label: tr.label,
          desc: tr.desc,
        });
      }
      continue;
    }

    const eqIdx = raw.indexOf('=');
    if (eqIdx > 0) {
      const key = raw.slice(0, eqIdx).trim();
      const valStr = raw.slice(eqIdx + 1).trim();
      if (!/^[A-Za-z0-9_.-]+$/.test(key)) continue;
      const parsed = parseScalar(valStr);
      const tr = translateKeyToFrench(key, currentSection);
      const options = getEnumOptionsForKey(key);
      fields.push({
        path: `KV::${i}::${key}`,
        key,
        section: currentSection,
        type: options ? 'select' : parsed.type,
        options: options || undefined,
        value: parsed.value,
        label: tr.label,
        desc: tr.desc,
      });
    }
  }

  return fields;
}

function parseXmlPropertyFile(content) {
  const fields = [];
  const rx = /<property\s+name="([^"]+)"\s+value="([^"]*)"\s*\/>/gi;
  let m;
  while ((m = rx.exec(content)) !== null) {
    const key = m[1];
    const parsed = parseScalar(m[2]);
    const tr = translateKeyToFrench(key, 'Paramètres du jeu');
    const options = getEnumOptionsForKey(key);
    fields.push({
      path: `XML::${key}`,
      key,
      section: 'Paramètres du jeu',
      type: options ? 'select' : parsed.type,
      options: options || undefined,
      value: parsed.value,
      label: tr.label,
      desc: tr.desc,
    });
  }
  return fields;
}

function parseScalar(str) {
  const clean = String(str ?? '').trim();
  if (/^(true|false)$/i.test(clean)) {
    return { type: 'boolean', value: clean.toLowerCase() === 'true' };
  }
  if (clean !== '' && /^-?\d+(?:\.\d+)?$/.test(clean)) {
    return { type: 'number', value: Number(clean) };
  }
  return { type: 'string', value: clean };
}

function parseConfigFileVisual(relPath, content) {
  const cleanContent = String(content ?? '').replace(/^\uFEFF/, '');
  const lower = relPath.toLowerCase();
  const isJson = lower.endsWith('.json') || lower.endsWith('.eco') || lower.endsWith('.eco.template');
  const isXml = lower.endsWith('.xml');

  if (isJson) {
    try {
      const parsed = JSON.parse(cleanContent);
      const fields = flattenJsonToFields(parsed);
      return { format: 'json', friendlyName: getFriendlyFileName(relPath), fields };
    } catch {
      return { format: 'raw', friendlyName: getFriendlyFileName(relPath), fields: [] };
    }
  }

  if (isXml) {
    const fields = parseXmlPropertyFile(cleanContent);
    return { format: fields.length ? 'xml' : 'raw', friendlyName: getFriendlyFileName(relPath), fields };
  }

  const kvFields = parseKeyValueFile(cleanContent);
  return { format: kvFields.length ? 'kv' : 'raw', friendlyName: getFriendlyFileName(relPath), fields: kvFields };
}

function applyVisualEditsToContent(relPath, originalContent, updatesMap) {
  const cleanOriginal = String(originalContent ?? '').replace(/^\uFEFF/, '');
  const lower = relPath.toLowerCase();
  const isJson = lower.endsWith('.json') || lower.endsWith('.eco') || lower.endsWith('.eco.template');
  const isXml = lower.endsWith('.xml');

  if (isJson) {
    const parsed = JSON.parse(cleanOriginal);
    for (const [dotPath, val] of Object.entries(updatesMap)) {
      setNestedValue(parsed, dotPath, val);
    }
    return JSON.stringify(parsed, null, 2);
  }

  if (isXml) {
    let xml = cleanOriginal;
    for (const [pKey, val] of Object.entries(updatesMap)) {
      const key = pKey.replace(/^XML::/, '');
      const rx = new RegExp(`(<property\\s+name="${key.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}"\\s+value=")[^"]*("\\s*/>)`, 'i');
      xml = xml.replace(rx, `$1${val}$2`);
    }
    return xml;
  }

  const lines = originalContent.split(/\r?\n/);
  for (const [pKey, val] of Object.entries(updatesMap)) {
    if (pKey.startsWith('PALWORLD::')) {
      const k = pKey.slice('PALWORLD::'.length);
      for (let i = 0; i < lines.length; i++) {
        if (/^OptionSettings=\(/i.test(lines[i].trim())) {
          const formatted =
            typeof val === 'boolean'
              ? val
                ? 'True'
                : 'False'
              : typeof val === 'string' && !/^[A-Za-z0-9._-]+$/.test(val)
              ? `"${val}"`
              : String(val);
          const rx = new RegExp(`(${k}=)("[^"]*"|[^,)]+)`);
          if (rx.test(lines[i])) {
            lines[i] = lines[i].replace(rx, `$1${formatted}`);
          }
        }
      }
    } else if (pKey.startsWith('KV::')) {
      const [, lineIdxStr, key] = pKey.split('::');
      const idx = Number(lineIdxStr);
      if (!Number.isNaN(idx) && lines[idx] !== undefined) {
        const formatted = typeof val === 'boolean' ? (val ? 'true' : 'false') : String(val);
        lines[idx] = `${key}=${formatted}`;
      }
    }
  }
  return lines.join('\n');
}

module.exports = {
  getFriendlyFileName,
  translateKeyToFrench,
  parseConfigFileVisual,
  applyVisualEditsToContent,
};
