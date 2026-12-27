/**
 * Catalogue COMPLET des options, cartes officielles, modes de jeu et profils 1-clic
 * 100 % en français pour chaque jeu de SquadHost.
 * Si un jeu est défini dans GAME_EXTRA_PRESETS, ses options remplacent et complètent games.js.
 */

const ARK_SHARED_OPTIONS = [
  { key: 'harvestMult', label: 'Multiplicateur de récolte (bois, pierre, métal…)', type: 'select', default: '2', options: [
    { value: '1', label: 'Officiel (x1)' },
    { value: '2', label: 'Confort (x2)' },
    { value: '3', label: 'Rapide (x3)' },
    { value: '5', label: 'Boosté (x5)' },
    { value: '10', label: 'Ultra (x10)' },
    { value: '20', label: 'Méga (x20)' },
  ]},
  { key: 'tamingMult', label: 'Vitesse d’apprivoisement (Taming)', type: 'select', default: '3', options: [
    { value: '1', label: 'Officiel (x1)' },
    { value: '2', label: 'x2' },
    { value: '3', label: 'Confort (x3)' },
    { value: '5', label: 'Rapide (x5)' },
    { value: '10', label: 'Très rapide (x10)' },
    { value: '25', label: 'Quasi instantané (x25)' },
  ]},
  { key: 'xpMult', label: 'Multiplicateur d’XP', type: 'select', default: '2', options: [
    { value: '1', label: 'Officiel (x1)' },
    { value: '2', label: 'Double (x2)' },
    { value: '3', label: 'Rapide (x3)' },
    { value: '5', label: 'Boosté (x5)' },
    { value: '10', label: 'Ultra (x10)' },
  ]},
  { key: 'eggHatchMult', label: 'Vitesse d’éclosion des œufs', type: 'select', default: '5', options: [
    { value: '1', label: 'Officiel (x1)' },
    { value: '3', label: 'x3' },
    { value: '5', label: 'Rapide (x5)' },
    { value: '10', label: 'Très rapide (x10)' },
    { value: '25', label: 'Ultra rapide (x25)' },
  ]},
  { key: 'babyMatureMult', label: 'Vitesse de croissance des bébés dinos', type: 'select', default: '5', options: [
    { value: '1', label: 'Officiel (x1)' },
    { value: '3', label: 'x3' },
    { value: '5', label: 'Rapide (x5)' },
    { value: '10', label: 'Très rapide (x10)' },
    { value: '25', label: 'Ultra rapide (x25)' },
  ]},
  { key: 'matingInterval', label: 'Délai entre deux accouplements', type: 'select', default: '0.5', options: [
    { value: '0.1', label: 'Très court (x10 plus fréquent)' },
    { value: '0.25', label: 'Court (x4 plus fréquent)' },
    { value: '0.5', label: 'Confort (x2 plus fréquent)' },
    { value: '1.0', label: 'Officiel (Normal)' },
  ]},
  { key: 'difficultyOffset', label: 'Niveau max des dinos sauvages', type: 'select', default: '5.0', options: [
    { value: '1.0', label: 'Facile (Niveau 30 max)' },
    { value: '3.0', label: 'Moyen (Niveau 90 max)' },
    { value: '5.0', label: 'Officiel (Niveau 150 max)' },
    { value: '6.0', label: 'Élevé (Niveau 180 max)' },
    { value: '10.0', label: 'Extrême (Niveau 300 max)' },
  ]},
  { key: 'pve', label: 'Mode PvE (Coop sans PvP entre potes)', type: 'toggle', default: true },
  { key: 'flyerCarry', label: 'Autoriser les volants à porter des dinos en PvE', type: 'toggle', default: true },
  { key: 'showMapLocation', label: 'Afficher sa position sur la carte', type: 'toggle', default: true },
  { key: 'thirdPerson', label: 'Autoriser la caméra 3e personne', type: 'toggle', default: true },
  { key: 'crosshair', label: 'Afficher le viseur au centre de l’écran', type: 'toggle', default: true },
  { key: 'noDecay', label: 'Désactiver la dégradation des bases PvE', type: 'toggle', default: true },
  { key: 'preventOfflinePvP', label: 'Protection hors-ligne (anti-raid quand déco)', type: 'toggle', default: true },
  { key: 'allowCaveBuilding', label: 'Autoriser la construction dans les grottes', type: 'toggle', default: false },
  { key: 'playerDamageMult', label: 'Dégâts infligés par les joueurs', type: 'select', default: '1.0', options: [
    { value: '1.0', label: 'Normal (x1)' },
    { value: '1.5', label: 'Fort (x1.5)' },
    { value: '2.0', label: 'Double (x2)' },
  ]},
  { key: 'dinoDamageMult', label: 'Dégâts des dinos sauvages', type: 'select', default: '1.0', options: [
    { value: '0.5', label: 'Doux (x0.5)' },
    { value: '1.0', label: 'Normal (x1)' },
    { value: '1.5', label: 'Dangereux (x1.5)' },
  ]},
  { key: 'tamedDinoWeight', label: 'Poids transportable des dinos apprivoisés', type: 'select', default: '2.0', options: [
    { value: '1.0', label: 'Officiel (x1)' },
    { value: '2.0', label: 'Confort (x2)' },
    { value: '5.0', label: 'Super porteur (x5)' },
    { value: '10.0', label: 'Illimité ou presque (x10)' },
  ]},
  { key: 'resourceRespawn', label: 'Vitesse de réapparition des ressources', type: 'select', default: '0.5', options: [
    { value: '0.25', label: 'Très rapide (4x plus vite)' },
    { value: '0.5', label: 'Rapide (2x plus vite)' },
    { value: '1.0', label: 'Officiel (Normal)' },
  ]},
  { key: 'supplyCrateLoot', label: 'Qualité du loot dans les rayons (Drops)', type: 'select', default: '1.5', options: [
    { value: '1.0', label: 'Officiel (x1)' },
    { value: '1.5', label: 'Amélioré (x1.5)' },
    { value: '2.5', label: 'Généreux (x2.5)' },
    { value: '4.0', label: 'Épique (x4)' },
  ]},
  { key: 'dayCycleSpeed', label: 'Vitesse globale du cycle Jour/Nuit', type: 'select', default: '1.0', options: [
    { value: '0.5', label: 'Journées 2x plus longues' },
    { value: '1.0', label: 'Normale' },
    { value: '1.5', label: 'Plus rapide (x1.5)' },
  ]},
  { key: 'nightSpeed', label: 'Durée de la nuit', type: 'select', default: '2.0', options: [
    { value: '1.0', label: 'Normale' },
    { value: '2.0', label: 'Nuits 2x plus courtes (Recommandé)' },
    { value: '3.0', label: 'Nuits 3x plus courtes' },
  ]},
];

const GAME_EXTRA_PRESETS = {
  // ========================
  // ARK SURVIVAL EVOLVED (12 CARTES OFFICIELLES + 14 OPTIONS)
  // ========================
  'ark-se': [
    { key: 'map', label: 'Carte (les 12 cartes officielles ARK SE)', type: 'select', default: 'TheIsland', options: [
      { value: 'TheIsland', label: 'The Island (Classique)' },
      { value: 'TheCenter', label: 'The Center' },
      { value: 'ScorchedEarth_P', label: 'Scorched Earth (Désert)' },
      { value: 'Ragnarok', label: 'Ragnarok (Très populaire)' },
      { value: 'Aberration_P', label: 'Aberration (Souterrain)' },
      { value: 'Extinction', label: 'Extinction (Titans & Ville)' },
      { value: 'Valguero_P', label: 'Valguero' },
      { value: 'Genesis', label: 'Genesis: Part 1' },
      { value: 'CrystalIsles', label: 'Crystal Isles' },
      { value: 'Gen2', label: 'Genesis: Part 2' },
      { value: 'LostIsland', label: 'Lost Island' },
      { value: 'Fjordur', label: 'Fjordur (Vikings & Boss)' },
    ]},
    ...ARK_SHARED_OPTIONS,
  ],

  // ========================
  // ARK SURVIVAL ASCENDED (11 CARTES OFFICIELLES _WP + CROSSPLAY + BATTLEYE + 14 OPTIONS)
  // ========================
  'ark-sa': [
    { key: 'map', label: 'Carte (toutes les cartes officielles ARK Ascended)', type: 'select', default: 'TheIsland_WP', options: [
      { value: 'TheIsland_WP', label: 'The Island' },
      { value: 'ScorchedEarth_WP', label: 'Scorched Earth' },
      { value: 'TheCenter_WP', label: 'The Center' },
      { value: 'Aberration_WP', label: 'Aberration' },
      { value: 'Extinction_WP', label: 'Extinction' },
      { value: 'Ragnarok_WP', label: 'Ragnarok' },
      { value: 'Valguero_WP', label: 'Valguero' },
      { value: 'Genesis_WP', label: 'Genesis: Part 1' },
      { value: 'Astraeos_WP', label: 'Astraeos (Grèce antique)' },
      { value: 'LostColony_WP', label: 'Lost Colony' },
      { value: 'BobsMissions_WP', label: 'Club ARK (Mini-jeux)' },
    ]},
    { key: 'crossplay', label: 'Crossplay PC + PS5 + Xbox', type: 'toggle', default: true },
    { key: 'battleye', label: 'Anti-triche BattlEye (OFF recommandé entre potes)', type: 'toggle', default: false },
    ...ARK_SHARED_OPTIONS,
  ],

  // ========================
  // MINECRAFT JAVA (COMPLET)
  // ========================
  'minecraft-java': [
    { key: 'gamemode', label: 'Mode de jeu par défaut', type: 'select', default: 'survival', options: [
      { value: 'survival', label: 'Survie' },
      { value: 'creative', label: 'Créatif' },
      { value: 'adventure', label: 'Aventure' },
    ]},
    { key: 'difficulty', label: 'Difficulté', type: 'select', default: 'normal', options: [
      { value: 'peaceful', label: 'Paisible (sans monstres)' },
      { value: 'easy', label: 'Facile' },
      { value: 'normal', label: 'Normale' },
      { value: 'hard', label: 'Difficile' },
    ]},
    { key: 'levelType', label: 'Type de monde', type: 'select', default: 'minecraft:normal', options: [
      { value: 'minecraft:normal', label: 'Normal (Classique)' },
      { value: 'minecraft:flat', label: 'Monde Plat (Construction)' },
      { value: 'minecraft:large_biomes', label: 'Grands Biomes' },
      { value: 'minecraft:amplified', label: 'Amplifié (Montagnes géantes)' },
    ]},
    { key: 'pvp', label: 'Combat entre joueurs (PvP)', type: 'toggle', default: true },
    { key: 'spawnMonsters', label: 'Apparition des monstres la nuit', type: 'toggle', default: true },
    { key: 'spawnAnimals', label: 'Apparition des animaux', type: 'toggle', default: true },
    { key: 'spawnNpcs', label: 'Apparition des villageois', type: 'toggle', default: true },
    { key: 'allowNether', label: 'Activer le Nether', type: 'toggle', default: true },
    { key: 'allowFlight', label: 'Autoriser le vol (utile avec les mods)', type: 'toggle', default: true },
    { key: 'hardcore', label: 'Mode Hardcore (1 seule vie)', type: 'toggle', default: false },
    { key: 'viewDistance', label: 'Distance de vue (chunks)', type: 'select', default: '10', options: [
      { value: '6', label: '6 chunks (PC léger)' },
      { value: '10', label: '10 chunks (Recommandé)' },
      { value: '14', label: '14 chunks (Loin)' },
      { value: '20', label: '20 chunks (Très loin)' },
    ]},
    { key: 'simulationDistance', label: 'Distance de simulation (mobs/redstone)', type: 'select', default: '8', options: [
      { value: '6', label: '6 chunks (Éco CPU)' },
      { value: '8', label: '8 chunks (Recommandé)' },
      { value: '12', label: '12 chunks (Large)' },
    ]},
    { key: 'forceGamemode', label: 'Forcer le mode de jeu à chaque connexion', type: 'toggle', default: false },
    { key: 'commandBlocks', label: 'Activer les Blocs de commande', type: 'toggle', default: true },
    { key: 'spawnProtection', label: 'Protection du spawn (0 = libre partout)', type: 'select', default: '0', options: [
      { value: '0', label: '0 bloc (Tes potes construisent partout)' },
      { value: '8', label: '8 blocs' },
      { value: '16', label: '16 blocs (Par défaut Mojang)' },
    ]},
    { key: 'cracked', label: 'Accepter versions hors-ligne (offline-mode)', type: 'toggle', default: false },
    { key: 'seed', label: 'Graine du monde / Seed (optionnel)', type: 'text', default: '' },
  ],

  // ========================
  // MINECRAFT BEDROCK
  // ========================
  'minecraft-bedrock': [
    { key: 'gamemode', label: 'Mode de jeu', type: 'select', default: 'survival', options: [
      { value: 'survival', label: 'Survie' },
      { value: 'creative', label: 'Créatif' },
      { value: 'adventure', label: 'Aventure' },
    ]},
    { key: 'difficulty', label: 'Difficulté', type: 'select', default: 'normal', options: [
      { value: 'peaceful', label: 'Paisible' },
      { value: 'easy', label: 'Facile' },
      { value: 'normal', label: 'Normale' },
      { value: 'hard', label: 'Difficile' },
    ]},
    { key: 'allowCheats', label: 'Autoriser les commandes / triches', type: 'toggle', default: false },
    { key: 'viewDistance', label: 'Distance de vue (chunks)', type: 'select', default: '16', options: [
      { value: '8', label: '8 chunks (Léger)' },
      { value: '16', label: '16 chunks (Normal)' },
      { value: '32', label: '32 chunks (Max)' },
    ]},
    { key: 'seed', label: 'Graine du monde / Seed (optionnel)', type: 'text', default: '' },
  ],

  // ========================
  // VALHEIM (COMPLET)
  // ========================
  valheim: [
    { key: 'resources', label: 'Multiplicateur de récolte (bois, minerais, loot)', type: 'select', default: '1', options: [
      { value: '0.5', label: 'Rare (x0.5)' },
      { value: '1', label: 'Normal (x1)' },
      { value: '1.5', label: 'Confort (x1.5)' },
      { value: '2', label: 'Double (x2)' },
      { value: '3', label: 'Triple (x3)' },
    ]},
    { key: 'combat', label: 'Difficulté des combats', type: 'select', default: 'normal', options: [
      { value: 'veryeasy', label: 'Très facile' },
      { value: 'easy', label: 'Facile' },
      { value: 'normal', label: 'Normale' },
      { value: 'hard', label: 'Difficile' },
      { value: 'veryhard', label: 'Très difficile' },
    ]},
    { key: 'deathPenalty', label: 'Pénalité à la mort', type: 'select', default: 'normal', options: [
      { value: 'casual', label: 'Chill (tu gardes ton équipement !)' },
      { value: 'veryeasy', label: 'Très faible perte d’XP' },
      { value: 'easy', label: 'Faible perte d’XP' },
      { value: 'normal', label: 'Normale' },
      { value: 'hard', label: 'Difficile' },
      { value: 'hardcore', label: 'Hardcore (tout perdu !)' },
    ]},
    { key: 'portals', label: 'Règles des portails', type: 'select', default: 'normal', options: [
      { value: 'casual', label: 'Tout passe par portail (minerais autorisés !)' },
      { value: 'normal', label: 'Normales (minerais bloqués)' },
      { value: 'hard', label: 'Sans portails (navigation obligatoire)' },
    ]},
    { key: 'raids', label: 'Attaques de base (Raids)', type: 'select', default: 'normal', options: [
      { value: 'none', label: 'Désactivées (base toujours en paix)' },
      { value: 'muchless', label: 'Très rares' },
      { value: 'less', label: 'Rares' },
      { value: 'normal', label: 'Normales' },
      { value: 'more', label: 'Fréquentes' },
    ]},
    { key: 'hammerMode', label: 'Mode Construction gratuite (Hammer)', type: 'toggle', default: false },
    { key: 'crossplay', label: 'Activer Crossplay (PC + Xbox)', type: 'toggle', default: true },
    { key: 'public', label: 'Visible dans la liste publique', type: 'toggle', default: false },
  ],

  // ========================
  // PALWORLD (COMPLET)
  // ========================
  palworld: [
    { key: 'expRate', label: 'Multiplicateur d’XP', type: 'select', default: '1.0', options: [
      { value: '0.5', label: 'Lent (x0.5)' },
      { value: '1.0', label: 'Normal (x1)' },
      { value: '2.0', label: 'Rapide (x2)' },
      { value: '3.0', label: 'Turbo (x3)' },
      { value: '5.0', label: 'Ultra (x5)' },
    ]},
    { key: 'harvestRate', label: 'Multiplicateur de récolte & ressources', type: 'select', default: '1.0', options: [
      { value: '1.0', label: 'Normal (x1)' },
      { value: '2.0', label: 'Double (x2)' },
      { value: '3.0', label: 'Triple (x3)' },
      { value: '5.0', label: 'Méga (x5)' },
    ]},
    { key: 'captureRate', label: 'Taux de capture des Pals', type: 'select', default: '1.0', options: [
      { value: '1.0', label: 'Normal (x1)' },
      { value: '1.5', label: 'Facile (x1.5)' },
      { value: '2.0', label: 'Très facile (x2)' },
    ]},
    { key: 'workSpeed', label: 'Vitesse de travail des Pals au camp', type: 'select', default: '1.0', options: [
      { value: '1.0', label: 'Normale (x1)' },
      { value: '2.0', label: 'Rapide (x2)' },
      { value: '3.0', label: 'Turbo (x3)' },
    ]},
    { key: 'eggHatchHours', label: 'Temps d’éclosion des gros œufs', type: 'select', default: '2.0', options: [
      { value: '0.0', label: 'Instantané (0h)' },
      { value: '0.5', label: '30 minutes' },
      { value: '1.0', label: '1 heure' },
      { value: '2.0', label: 'Normal (2h)' },
    ]},
    { key: 'baseWorkers', label: 'Nombre max de Pals travailleurs par camp', type: 'select', default: '15', options: [
      { value: '15', label: '15 Pals (Normal)' },
      { value: '20', label: '20 Pals (Grand camp)' },
      { value: '30', label: '30 Pals (Méga camp)' },
    ]},
    { key: 'staminaRate', label: 'Consommation d’endurance & faim', type: 'select', default: '1.0', options: [
      { value: '0.5', label: 'Moitié moins (confort)' },
      { value: '1.0', label: 'Normale' },
    ]},
    { key: 'dayTimeSpeed', label: 'Vitesse de la journée', type: 'select', default: '1.0', options: [
      { value: '0.5', label: 'Journées 2x plus longues' },
      { value: '1.0', label: 'Normale' },
      { value: '2.0', label: 'Rapide (x2)' },
    ]},
    { key: 'nightTimeSpeed', label: 'Vitesse de la nuit', type: 'select', default: '1.0', options: [
      { value: '1.0', label: 'Normale' },
      { value: '2.0', label: 'Nuits 2x plus courtes' },
      { value: '3.0', label: 'Nuits 3x plus courtes' },
    ]},
    { key: 'palSpawnNumRate', label: 'Quantité de Pals sauvages', type: 'select', default: '1.0', options: [
      { value: '1.0', label: 'Normal (x1)' },
      { value: '1.5', label: 'Abondant (x1.5)' },
      { value: '2.0', label: 'Double (x2)' },
    ]},
    { key: 'damageFromPlayer', label: 'Dégâts infligés par les joueurs', type: 'select', default: '1.0', options: [
      { value: '1.0', label: 'Normal (x1)' },
      { value: '1.5', label: 'Fort (x1.5)' },
      { value: '2.0', label: 'Double (x2)' },
    ]},
    { key: 'damageToPlayer', label: 'Dégâts subis par les joueurs', type: 'select', default: '1.0', options: [
      { value: '0.5', label: 'Moitié moins (Facile)' },
      { value: '1.0', label: 'Normal (x1)' },
      { value: '1.5', label: 'Difficile (x1.5)' },
    ]},
    { key: 'structureDecay', label: 'Dégradation des bases hors camp', type: 'select', default: '1.0', options: [
      { value: '0.0', label: 'Désactivée (0)' },
      { value: '0.5', label: 'Réduite (x0.5)' },
      { value: '1.0', label: 'Normale (x1)' },
    ]},
    { key: 'guildPlayerMax', label: 'Joueurs max par guilde', type: 'select', default: '20', options: [
      { value: '10', label: '10 joueurs' },
      { value: '20', label: '20 joueurs (Normal)' },
      { value: '32', label: '32 joueurs' },
    ]},
    { key: 'raids', label: 'Raids ennemis sur ta base', type: 'toggle', default: true },
    { key: 'pvp', label: 'Combat entre joueurs (PvP)', type: 'toggle', default: false },
    { key: 'deathPenalty', label: 'Pénalité à la mort', type: 'select', default: 'Item', options: [
      { value: 'None', label: 'Ne rien perdre (Chill)' },
      { value: 'Item', label: 'Perdre les objets (garde l’équipement)' },
      { value: 'ItemAndEquipment', label: 'Objets + équipement' },
      { value: 'All', label: 'Tout perdre (y compris Pals)' },
    ]},
  ],

  // ========================
  // 7 DAYS TO DIE (TOUTES LES CARTES + OPTIONS)
  // ========================
  '7-days-to-die': [
    { key: 'world', label: 'Carte (Navezgane, Pregen ou Aléatoire)', type: 'select', default: 'Navezgane', options: [
      { value: 'Navezgane', label: 'Navezgane (Carte officielle faite main)' },
      { value: 'Pregen04k1', label: 'Pregen 4K (Petite — rapide)' },
      { value: 'Pregen06k1', label: 'Pregen 6K (Moyenne — idéale potes)' },
      { value: 'Pregen08k1', label: 'Pregen 8K (Grande)' },
      { value: 'Pregen10k1', label: 'Pregen 10K (Immense)' },
      { value: 'RWG', label: 'Monde Aléatoire (Random Gen)' },
    ]},
    { key: 'difficulty', label: 'Difficulté des zombies', type: 'select', default: '2', options: [
      { value: '0', label: 'Charognard (Très facile)' },
      { value: '1', label: 'Aventurier (Facile)' },
      { value: '2', label: 'Nomade (Normal)' },
      { value: '3', label: 'Guerrier (Difficile)' },
      { value: '4', label: 'Survivaliste (Très difficile)' },
      { value: '5', label: 'Dément (Extrême)' },
    ]},
    { key: 'xpMult', label: 'Multiplicateur d’XP', type: 'select', default: '100', options: [
      { value: '100', label: 'Normal (100%)' },
      { value: '150', label: 'Rapide (150%)' },
      { value: '200', label: 'Double (200%)' },
      { value: '300', label: 'Triple (300%)' },
    ]},
    { key: 'lootAbundance', label: 'Quantité de loot & récolte', type: 'select', default: '100', options: [
      { value: '50', label: 'Rare (50%)' },
      { value: '100', label: 'Normal (100%)' },
      { value: '150', label: 'Généreux (150%)' },
      { value: '200', label: 'Double (200%)' },
    ]},
    { key: 'bloodMoonFreq', label: 'Lune de Sang (Horde de zombies)', type: 'select', default: '7', options: [
      { value: '0', label: 'Désactivée (sans horde)' },
      { value: '7', label: 'Tous les 7 jours (Classique)' },
      { value: '14', label: 'Tous les 14 jours (Tranquille)' },
      { value: '3', label: 'Tous les 3 jours (Intense !)' },
    ]},
    { key: 'dayLength', label: 'Durée d’une journée en jeu (minutes réelles)', type: 'select', default: '60', options: [
      { value: '40', label: '40 minutes (Rapide)' },
      { value: '60', label: '60 minutes (Normal)' },
      { value: '90', label: '90 minutes (Journées longues)' },
      { value: '120', label: '120 minutes (Très longues)' },
    ]},
    { key: 'dropOnDeath', label: 'À la mort', type: 'select', default: '1', options: [
      { value: '0', label: 'Ne rien perdre !' },
      { value: '1', label: 'Perdre seulement le sac à dos' },
      { value: '2', label: 'Perdre sac + ceinture' },
    ]},
    { key: 'airDropFreq', label: 'Colis aériens (AirDrops)', type: 'select', default: '72', options: [
      { value: '0', label: 'Désactivés' },
      { value: '24', label: 'Tous les jours' },
      { value: '72', label: 'Tous les 3 jours (Normal)' },
      { value: '168', label: 'Toutes les semaines' },
    ]},
    { key: 'zombieMove', label: 'Vitesse des zombies le JOUR', type: 'select', default: '0', options: [
      { value: '0', label: 'Marchent (Classique)' },
      { value: '1', label: 'Trottinent' },
      { value: '2', label: 'Courent' },
      { value: '3', label: 'Sprintent' },
    ]},
    { key: 'zombieMoveNight', label: 'Vitesse des zombies la NUIT', type: 'select', default: '3', options: [
      { value: '0', label: 'Marchent (Chill)' },
      { value: '1', label: 'Trottinent' },
      { value: '2', label: 'Courent' },
      { value: '3', label: 'Sprintent (Classique)' },
    ]},
    { key: 'bloodMoonEnemyCount', label: 'Zombies par joueur pendant la Lune de Sang', type: 'select', default: '8', options: [
      { value: '4', label: '4 zombies (Léger)' },
      { value: '8', label: '8 zombies (Normal)' },
      { value: '16', label: '16 zombies (Intense)' },
      { value: '32', label: '32 zombies (Chaos !)' },
    ]},
    { key: 'maxSpawnedZombies', label: 'Limite totale de zombies sur la carte', type: 'select', default: '64', options: [
      { value: '32', label: '32 (Éco CPU)' },
      { value: '64', label: '64 (Normal)' },
      { value: '96', label: '96 (Chargé)' },
    ]},
    { key: 'landClaimSize', label: 'Taille de la zone protégée (Land Claim)', type: 'select', default: '41', options: [
      { value: '41', label: '41 blocs (Normal)' },
      { value: '71', label: '71 blocs (Grande base)' },
    ]},
    { key: 'buildCreate', label: 'Activer le Menu Créatif (triche/construction)', type: 'toggle', default: false },
  ],

  // ========================
  // PROJECT ZOMBOID (CARTES + SURVIE)
  // ========================
  'project-zomboid': [
    { key: 'map', label: 'Zone de départ', type: 'select', default: 'Muldraugh, KY', options: [
      { value: 'Muldraugh, KY', label: 'Muldraugh (Classique)' },
      { value: 'Riverside, KY', label: 'Riverside (Calme / débutants)' },
      { value: 'Rosewood, KY', label: 'Rosewood (Commissariat & caserne)' },
      { value: 'West Point, KY', label: 'West Point (Difficile)' },
      { value: 'Louisville, KY', label: 'Louisville (Grande ville hardcore)' },
    ]},
    { key: 'zombies', label: 'Quantité de zombies', type: 'select', default: 'Normal', options: [
      { value: 'Low', label: 'Faible (Chill)' },
      { value: 'Normal', label: 'Normale' },
      { value: 'High', label: 'Élevée (Hardcore)' },
    ]},
    { key: 'transmission', label: 'Infection zombie', type: 'select', default: 'SalivaOnly', options: [
      { value: 'None', label: 'Désactivée (impossible d’être infecté)' },
      { value: 'SalivaOnly', label: 'Morsure uniquement (Recommandé)' },
      { value: 'BloodAndSaliva', label: 'Sang + Salive (Classique)' },
    ]},
    { key: 'loot', label: 'Quantité de loot (nourriture, armes, livres)', type: 'select', default: 'Normal', options: [
      { value: 'Rare', label: 'Rare' },
      { value: 'Normal', label: 'Normale' },
      { value: 'Abundant', label: 'Abondante (Confort)' },
    ]},
    { key: 'xpMult', label: 'Multiplicateur d’XP', type: 'select', default: '2.0', options: [
      { value: '1.0', label: 'Normal (x1)' },
      { value: '2.0', label: 'Rapide (x2)' },
      { value: '5.0', label: 'Très rapide (x5)' },
    ]},
    { key: 'pvp', label: 'Autoriser le PvP entre potes', type: 'toggle', default: false },
    { key: 'pauseEmpty', label: 'Pause automatique quand personne ne joue', type: 'toggle', default: true },
  ],

  // ========================
  // CONAN EXILES (LES 2 CARTES + OPTIONS)
  // ========================
  'conan-exiles': [
    { key: 'map', label: 'Carte', type: 'select', default: 'ConanSandbox', options: [
      { value: 'ConanSandbox', label: 'Les Terres de l’Exil (Exiled Lands)' },
      { value: 'DLC_Siptah', label: 'L’Île de Siptah (Isle of Siptah)' },
    ]},
    { key: 'harvestMult', label: 'Multiplicateur de récolte', type: 'select', default: '2.0', options: [
      { value: '1.0', label: 'Officiel (x1)' },
      { value: '2.0', label: 'Confort (x2)' },
      { value: '3.0', label: 'Rapide (x3)' },
      { value: '5.0', label: 'Turbo (x5)' },
    ]},
    { key: 'xpMult', label: 'Multiplicateur d’XP', type: 'select', default: '2.0', options: [
      { value: '1.0', label: 'Normal (x1)' },
      { value: '2.0', label: 'Double (x2)' },
      { value: '4.0', label: 'Rapide (x4)' },
    ]},
    { key: 'craftSpeed', label: 'Vitesse de fabrication & conversion Thralls', type: 'select', default: '0.5', options: [
      { value: '0.25', label: '4x plus rapide' },
      { value: '0.5', label: '2x plus rapide' },
      { value: '1.0', label: 'Normale' },
    ]},
    { key: 'pvp', label: 'Activer le PvP', type: 'toggle', default: false },
    { key: 'dropOnDeath', label: 'Perdre son inventaire à la mort', type: 'toggle', default: false },
    { key: 'buildingDecay', label: 'Dégradation automatique des bases', type: 'toggle', default: false },
  ],

  // ========================
  // RUST (TOUTES LES CARTES + OPTIONS)
  // ========================
  rust: [
    { key: 'level', label: 'Type de carte', type: 'select', default: 'Procedural Map', options: [
      { value: 'Procedural Map', label: 'Carte Procédurale (Recommandée)' },
      { value: 'Barren', label: 'Barren (Ultra fluide, sans herbe)' },
      { value: 'HapisIsland', label: 'Hapis Island (Carte faite main)' },
      { value: 'SavasIsland', label: 'Savas Island (Petite île PvP fun)' },
    ]},
    { key: 'worldSize', label: 'Taille de l’île', type: 'select', default: '2500', options: [
      { value: '1500', label: 'Très petite (1500 — ultra rapide)' },
      { value: '2000', label: 'Petite (2000 — idéal 5–10 potes)' },
      { value: '2500', label: 'Moyenne (2500)' },
      { value: '3500', label: 'Grande (3500)' },
      { value: '4500', label: 'Immense (4500)' },
    ]},
    { key: 'seed', label: 'Graine de la carte / Seed (optionnel)', type: 'text', default: '' },
    { key: 'pve', label: 'Mode PvE (sans raids ni dégâts joueurs)', type: 'toggle', default: false },
    { key: 'decayScale', label: 'Entretien / dégradation des bases', type: 'select', default: '0.5', options: [
      { value: '0', label: 'Désactivée (aucun entretien requis)' },
      { value: '0.5', label: 'Réduite (50%)' },
      { value: '1', label: 'Normale (100%)' },
    ]},
    { key: 'radiation', label: 'Radiations dans les monuments', type: 'toggle', default: true },
  ],

  // ========================
  // ENSHROUDED / V RISING / TERRARIA / TMODLOADER / SPACE ENGINEERS / SATISFACTORY
  // ========================
  enshrouded: [
    { key: 'difficulty', label: 'Difficulté globale', type: 'select', default: 'Default', options: [
      { value: 'Relaxed', label: 'Détente (plus de loot, ennemis faciles)' },
      { value: 'Default', label: 'Normale' },
      { value: 'Hard', label: 'Difficile' },
      { value: 'Survival', label: 'Survie (Hardcore)' },
    ]},
    { key: 'lootFactor', label: 'Multiplicateur de récolte & loot', type: 'select', default: '1.0', options: [
      { value: '1.0', label: 'Normal (x1)' },
      { value: '1.5', label: 'Confort (x1.5)' },
      { value: '2.0', label: 'Double (x2)' },
    ]},
    { key: 'keepLootOnDeath', label: 'Garder ses objets à la mort', type: 'toggle', default: true },
    { key: 'dayLength', label: 'Durée du jour', type: 'select', default: 'normal', options: [
      { value: 'normal', label: 'Normale (30 min)' },
      { value: 'long', label: 'Longue (60 min)' },
    ]},
  ],
  'v-rising': [
    { key: 'mode', label: 'Règles du serveur', type: 'select', default: 'StandardPvE', options: [
      { value: 'StandardPvE', label: 'PvE Coop (entre potes)' },
      { value: 'StandardPvP', label: 'PvP Classique' },
      { value: 'StandardPvP_Duo', label: 'PvP Duo (équipes de 2)' },
    ]},
    { key: 'lootMult', label: 'Multiplicateur de récolte & loot', type: 'select', default: '1.0', options: [
      { value: '1.0', label: 'Normal (x1)' },
      { value: '2.0', label: 'Double (x2)' },
      { value: '3.0', label: 'Triple (x3)' },
      { value: '5.0', label: 'Turbo (x5)' },
    ]},
    { key: 'stackMult', label: 'Taille des piles dans l’inventaire', type: 'select', default: '1.0', options: [
      { value: '1.0', label: 'Normal (x1)' },
      { value: '2.0', label: 'Double (x2)' },
      { value: '5.0', label: 'Géant (x5)' },
    ]},
    { key: 'craftSpeedMult', label: 'Vitesse de fabrication (Craft)', type: 'select', default: '1.0', options: [
      { value: '1.0', label: 'Normale (x1)' },
      { value: '2.0', label: 'Rapide (x2)' },
      { value: '4.0', label: 'Turbo (x4)' },
    ]},
    { key: 'refineSpeedMult', label: 'Vitesse de raffinage (Fours / Scieries)', type: 'select', default: '1.0', options: [
      { value: '1.0', label: 'Normale (x1)' },
      { value: '2.0', label: 'Rapide (x2)' },
      { value: '4.0', label: 'Turbo (x4)' },
    ]},
    { key: 'bloodDrainMult', label: 'Vitesse de perte de sang', type: 'select', default: '1.0', options: [
      { value: '0.5', label: 'Moitié moins vite (Chill)' },
      { value: '1.0', label: 'Normale (x1)' },
      { value: '1.5', label: 'Rapide (x1.5)' },
    ]},
    { key: 'sunDamageMult', label: 'Dégâts du soleil', type: 'select', default: '1.0', options: [
      { value: '0.25', label: 'Très faibles (x0.25)' },
      { value: '0.5', label: 'Réduits (x0.5)' },
      { value: '1.0', label: 'Normaux (x1)' },
    ]},
    { key: 'castleHeartLimit', label: 'Châteaux max par joueur / clan', type: 'select', default: '2', options: [
      { value: '1', label: '1 château' },
      { value: '2', label: '2 châteaux (Normal)' },
      { value: '4', label: '4 châteaux' },
    ]},
    { key: 'teleportBound', label: 'Autoriser téléportation avec toutes les ressources', type: 'toggle', default: true },
    { key: 'clanSize', label: 'Taille max d’un clan', type: 'select', default: '4', options: [
      { value: '4', label: '4 vampires' },
      { value: '6', label: '6 vampires' },
      { value: '10', label: '10 vampires (toute la bande !)' },
    ]},
  ],
  terraria: [
    { key: 'worldSize', label: 'Taille du monde', type: 'select', default: '2', options: [
      { value: '1', label: 'Petit (rapide à explorer)' },
      { value: '2', label: 'Moyen (Recommandé)' },
      { value: '3', label: 'Grand (immense)' },
    ]},
    { key: 'difficulty', label: 'Difficulté', type: 'select', default: '0', options: [
      { value: '0', label: 'Classique' },
      { value: '1', label: 'Expert (boss améliorés + trésors)' },
      { value: '2', label: 'Maître (Hardcore)' },
      { value: '3', label: 'Aventure (Journey — mode créatif/chill)' },
    ]},
    { key: 'seed', label: 'Graine secrète / Seed (ex: drunk, fortheworthy)', type: 'text', default: '' },
  ],
  tmodloader: [
    { key: 'worldSize', label: 'Taille du monde', type: 'select', default: '2', options: [
      { value: '1', label: 'Petit' },
      { value: '2', label: 'Moyen (Recommandé)' },
      { value: '3', label: 'Grand (idéal pour Calamity)' },
    ]},
    { key: 'difficulty', label: 'Difficulté', type: 'select', default: '1', options: [
      { value: '0', label: 'Classique' },
      { value: '1', label: 'Expert (Recommandé moddé)' },
      { value: '2', label: 'Maître' },
      { value: '3', label: 'Aventure (Journey)' },
    ]},
  ],
  'space-engineers': [
    { key: 'scenario', label: 'Monde de départ', type: 'select', default: 'Star System', options: [
      { value: 'Star System', label: 'Système Solaire complet (Terre, Mars, Alien, Lune)' },
      { value: 'Earth Planet', label: 'Planète Terre' },
      { value: 'Empty World', label: 'Espace Vide (Astéroïdes)' },
      { value: 'Never Surrender', label: 'Défense de base (Never Surrender)' },
    ]},
    { key: 'inventoryMult', label: 'Taille de l’inventaire', type: 'select', default: '3', options: [
      { value: '1', label: 'Réaliste (x1)' },
      { value: '3', label: 'Confort (x3)' },
      { value: '10', label: 'Géant (x10)' },
    ]},
    { key: 'weldSpeed', label: 'Vitesse de soudure & raffinerie', type: 'select', default: '2', options: [
      { value: '1', label: 'Réaliste (x1)' },
      { value: '2', label: 'Rapide (x2)' },
      { value: '5', label: 'Turbo (x5)' },
    ]},
    { key: 'meteors', label: 'Pluies de météorites', type: 'toggle', default: false },
  ],
  satisfactory: [
    { key: 'autoPause', label: 'Mettre l’usine en pause quand personne ne joue', type: 'toggle', default: true },
    { key: 'autoSaveMinutes', label: 'Intervalle de sauvegarde automatique', type: 'select', default: '5', options: [
      { value: '5', label: 'Toutes les 5 min (Recommandé)' },
      { value: '15', label: 'Toutes les 15 min' },
      { value: '30', label: 'Toutes les 30 min' },
    ]},
    { key: 'keepInventory', label: 'Garder son inventaire à la mort', type: 'toggle', default: true },
  ],

  // ========================
  // FPS, SOURCE, DAYZ, ARMA, UNTURNED (TOUTES LES CARTES OFFICIELLES !)
  // ========================
  cs2: [
    { key: 'map', label: 'Carte de départ (11 cartes officielles)', type: 'select', default: 'de_dust2', options: [
      { value: 'de_dust2', label: 'Dust II' },
      { value: 'de_mirage', label: 'Mirage' },
      { value: 'de_inferno', label: 'Inferno' },
      { value: 'de_nuke', label: 'Nuke' },
      { value: 'de_ancient', label: 'Ancient' },
      { value: 'de_anubis', label: 'Anubis' },
      { value: 'de_overpass', label: 'Overpass' },
      { value: 'de_vertigo', label: 'Vertigo' },
      { value: 'de_train', label: 'Train' },
      { value: 'cs_office', label: 'Office (Otages)' },
      { value: 'cs_italy', label: 'Italy (Otages)' },
    ]},
    { key: 'gameMode', label: 'Mode de jeu', type: 'select', default: 'competitive', options: [
      { value: 'competitive', label: 'Compétitif (5v5)' },
      { value: 'wingman', label: 'Wingman (2v2)' },
      { value: 'casual', label: 'Occasionnel (Fun)' },
      { value: 'deathmatch', label: 'Match à mort (Deathmatch)' },
      { value: 'armsrace', label: 'Course à l’armement (Gun Game)' },
    ]},
    { key: 'bots', label: 'Ajouter des Bots pour compléter les équipes', type: 'toggle', default: true },
  ],
  'cs-source': [
    { key: 'map', label: 'Carte de départ', type: 'select', default: 'de_dust2', options: [
      { value: 'de_dust2', label: 'Dust II' },
      { value: 'de_inferno', label: 'Inferno' },
      { value: 'de_nuke', label: 'Nuke' },
      { value: 'de_train', label: 'Train' },
      { value: 'de_cbble', label: 'Cobblestone' },
      { value: 'de_aztec', label: 'Aztec' },
      { value: 'cs_office', label: 'Office' },
      { value: 'cs_italy', label: 'Italy' },
      { value: 'cs_assault', label: 'Assault' },
    ]},
    { key: 'bots', label: 'Activer les Bots', type: 'toggle', default: true },
  ],
  'cs-16': [
    { key: 'map', label: 'Carte de départ', type: 'select', default: 'de_dust2', options: [
      { value: 'de_dust2', label: 'de_dust2' },
      { value: 'de_inferno', label: 'de_inferno' },
      { value: 'de_nuke', label: 'de_nuke' },
      { value: 'de_aztec', label: 'de_aztec' },
      { value: 'de_train', label: 'de_train' },
      { value: 'cs_italy', label: 'cs_italy' },
      { value: 'cs_office', label: 'cs_office' },
      { value: 'cs_assault', label: 'cs_assault' },
    ]},
  ],
  'garrys-mod': [
    { key: 'gamemode', label: 'Mode de jeu', type: 'select', default: 'sandbox', options: [
      { value: 'sandbox', label: 'Sandbox (Construction libre)' },
      { value: 'terrortown', label: 'Trouble in Terrorist Town (TTT)' },
      { value: 'prop_hunt', label: 'Prop Hunt (Cache-cache objets)' },
      { value: 'murder', label: 'Murder (Enquête)' },
      { value: 'darkrp', label: 'DarkRP (Roleplay)' },
      { value: 'deathrun', label: 'Deathrun (Parcours pièges)' },
    ]},
    { key: 'map', label: 'Carte de départ', type: 'select', default: 'gm_construct', options: [
      { value: 'gm_construct', label: 'gm_construct (Classique)' },
      { value: 'gm_flatgrass', label: 'gm_flatgrass (Grande plaine)' },
      { value: 'gm_bigcity', label: 'gm_bigcity (Grande ville — Workshop)' },
      { value: 'ttt_minecraft_b5', label: 'ttt_minecraft_b5 (TTT)' },
    ]},
    { key: 'workshopCollection', label: 'ID Collection Steam Workshop (optionnel)', type: 'text', default: '' },
  ],
  sbox: [
    { key: 'gamePackage', label: 'Jeu / Mode s&box (ex: facepunch.sandbox)', type: 'select', default: 'facepunch.sandbox', options: [
      { value: 'facepunch.sandbox', label: 'Sandbox Officiel (facepunch.sandbox)' },
      { value: 'facepunch.deathmatch98', label: 'Deathmatch 98 (FPS rétro)' },
      { value: 'facepunch.pool', label: 'Billard / Pool' },
      { value: 'custom', label: 'Autre jeu sbox.game (indique son identifiant ci-dessous)' },
    ]},
    { key: 'customGame', label: 'Identifiant jeu personnalisé sbox.game (ex: auteur.monjeu)', type: 'text', default: '' },
    { key: 'mapPackage', label: 'Carte (Map sbox.game)', type: 'select', default: 'facepunch.flatgrass', options: [
      { value: 'facepunch.flatgrass', label: 'Flatgrass (Grande plaine)' },
      { value: 'facepunch.construct', label: 'Construct (Classique construction)' },
      { value: 'facepunch.square', label: 'Square (Place / Ville)' },
      { value: 'custom', label: 'Autre carte (indique son identifiant ci-dessous)' },
    ]},
    { key: 'customMap', label: 'Identifiant carte personnalisée (ex: auteur.macarte)', type: 'text', default: '' },
  ],
  l4d2: [
    { key: 'map', label: 'Campagne (les 14 campagnes officielles)', type: 'select', default: 'c1m1_hotel', options: [
      { value: 'c1m1_hotel', label: 'Dead Center' },
      { value: 'c2m1_highway', label: 'Dark Carnival' },
      { value: 'c3m1_plankcountry', label: 'Swamp Fever' },
      { value: 'c4m1_milltown_a', label: 'Hard Rain' },
      { value: 'c5m1_waterfront', label: 'The Parish' },
      { value: 'c6m1_riverbank', label: 'The Passing' },
      { value: 'c7m1_docks', label: 'The Sacrifice' },
      { value: 'c8m1_apartment', label: 'No Mercy' },
      { value: 'c9m1_alleys', label: 'Crash Course' },
      { value: 'c10m1_caves', label: 'Death Toll' },
      { value: 'c11m1_greenhouse', label: 'Dead Air' },
      { value: 'c12m1_hilltop', label: 'Blood Harvest' },
      { value: 'c13m1_alpinecreek', label: 'Cold Stream' },
      { value: 'c14m1_junkyard', label: 'The Last Stand' },
    ]},
    { key: 'gameMode', label: 'Mode de jeu', type: 'select', default: 'coop', options: [
      { value: 'coop', label: 'Campagne Coop' },
      { value: 'versus', label: 'Versus (Survivants vs Infectés)' },
      { value: 'survival', label: 'Survie (Vagues)' },
      { value: 'realism', label: 'Réalisme' },
    ]},
    { key: 'difficulty', label: 'Difficulté', type: 'select', default: 'Normal', options: [
      { value: 'Easy', label: 'Facile' },
      { value: 'Normal', label: 'Normale' },
      { value: 'Hard', label: 'Avancée' },
      { value: 'Impossible', label: 'Expert' },
    ]},
  ],
  tf2: [
    { key: 'map', label: 'Carte de départ', type: 'select', default: 'ctf_2fort', options: [
      { value: 'ctf_2fort', label: '2Fort (Capture de drapeau)' },
      { value: 'ctf_turbine', label: 'Turbine' },
      { value: 'ctf_doublecross', label: 'Doublecross' },
      { value: 'pl_upward', label: 'Upward (Charge utile)' },
      { value: 'pl_badwater', label: 'Badwater Basin' },
      { value: 'plr_hightower', label: 'Hightower (Fun)' },
      { value: 'cp_dustbowl', label: 'Dustbowl' },
      { value: 'koth_harvest_final', label: 'Harvest' },
      { value: 'mvm_mannhattan', label: 'Mannhattan (Coop Robots MvM)' },
      { value: 'mvm_rottenburg', label: 'Rottenburg (Coop Robots MvM)' },
    ]},
  ],
  unturned: [
    { key: 'map', label: 'Carte (13 cartes officielles)', type: 'select', default: 'PEI', options: [
      { value: 'PEI', label: 'PEI (Classique)' },
      { value: 'Washington', label: 'Washington' },
      { value: 'Russia', label: 'Russia (Grande carte)' },
      { value: 'Yukon', label: 'Yukon (Neige / survie)' },
      { value: 'Germany', label: 'Germany' },
      { value: 'Hawaii', label: 'Hawaii' },
      { value: 'France', label: 'France' },
      { value: 'Elver', label: 'Elver' },
      { value: 'Kuwait', label: 'Kuwait' },
      { value: 'Arid', label: 'Arid' },
      { value: 'A6 Polaris', label: 'A6 Polaris' },
      { value: 'Buak', label: 'Buak' },
      { value: 'Escalation', label: 'Escalation' },
    ]},
    { key: 'difficulty', label: 'Difficulté', type: 'select', default: 'Easy', options: [
      { value: 'Easy', label: 'Facile (plus de loot)' },
      { value: 'Normal', label: 'Normale' },
      { value: 'Hard', label: 'Difficile' },
    ]},
    { key: 'perspective', label: 'Caméra', type: 'select', default: 'Both', options: [
      { value: 'Both', label: '1ère et 3ème personne' },
      { value: 'First', label: '1ère personne uniquement' },
      { value: 'Vehicle', label: '3ème personne en véhicule uniquement' },
    ]},
    { key: 'pve', label: 'Mode PvE Coop (sans PvP)', type: 'toggle', default: true },
    { key: 'cheats', label: 'Autoriser les commandes admin / cheats', type: 'toggle', default: true },
  ],
  dayz: [
    { key: 'map', label: 'Carte officielle', type: 'select', default: 'dayzOffline.chernarusplus', options: [
      { value: 'dayzOffline.chernarusplus', label: 'Chernarus (Classique)' },
      { value: 'dayzOffline.enoch', label: 'Livonia (Enoch)' },
      { value: 'dayzOffline.sakhal', label: 'Sakhal (Frostline — Neige)' },
    ]},
    { key: 'thirdPerson', label: 'Autoriser la caméra 3ème personne', type: 'toggle', default: true },
    { key: 'crosshair', label: 'Afficher le viseur', type: 'toggle', default: true },
    { key: 'nightSpeed', label: 'Accélération de la nuit', type: 'select', default: '4', options: [
      { value: '1', label: 'Nuit temps réel (x1)' },
      { value: '4', label: 'Nuit rapide (x4 — Recommandé)' },
      { value: '12', label: 'Nuit très courte (x12)' },
    ]},
  ],
  'arma-3': [
    { key: 'map', label: 'Île / Carte', type: 'select', default: 'Altis', options: [
      { value: 'Altis', label: 'Altis (Grande île)' },
      { value: 'Stratis', label: 'Stratis (Petite île)' },
      { value: 'Tanoa', label: 'Tanoa (Jungle — DLC Apex)' },
      { value: 'Malden', label: 'Malden (Gratuit)' },
      { value: 'Enoch', label: 'Livonia (DLC Contact)' },
    ]},
    { key: 'difficulty', label: 'Difficulté IA', type: 'select', default: 'Regular', options: [
      { value: 'Recruit', label: 'Recrue (Facile)' },
      { value: 'Regular', label: 'Régulier (Normal)' },
      { value: 'Veteran', label: 'Vétéran (Difficile)' },
    ]},
    { key: 'thirdPerson', label: 'Autoriser la 3ème personne', type: 'toggle', default: true },
  ],
  'arma-reforger': [
    { key: 'scenario', label: 'Scénario / Carte officielle', type: 'select', default: 'Everon', options: [
      { value: 'Everon', label: 'Conflict : Everon (Grande île)' },
      { value: 'Arland', label: 'Conflict : Arland (Petite île)' },
      { value: 'GameMaster_Everon', label: 'Game Master : Everon (Bac à sable)' },
      { value: 'GameMaster_Arland', label: 'Game Master : Arland (Bac à sable)' },
    ]},
    { key: 'crossplay', label: 'Crossplay PC + Xbox + PS5', type: 'toggle', default: true },
    { key: 'thirdPerson', label: 'Autoriser la 3ème personne', type: 'toggle', default: true },
  ],
  'core-keeper': [
    { key: 'worldMode', label: 'Difficulté de la partie', type: 'select', default: '0', options: [
      { value: '2', label: 'Décontracté (Chill)' },
      { value: '0', label: 'Standard' },
      { value: '1', label: 'Difficile' },
      { value: '4', label: 'Créatif' },
    ]},
    { key: 'season', label: 'Événement saisonnier', type: 'select', default: '0', options: [
      { value: '0', label: 'Automatique (selon la date)' },
      { value: '1', label: 'Pâques' },
      { value: '2', label: 'Halloween' },
      { value: '3', label: 'Noël' },
      { value: '4', label: 'Saint-Valentin' },
    ]},
  ],
  'dont-starve-together': [
    { key: 'gameMode', label: 'Style de partie', type: 'select', default: 'endless', options: [
      { value: 'endless', label: 'Infini (résurrection au portail — Recommandé)' },
      { value: 'survival', label: 'Survie classique' },
      { value: 'wilderness', label: 'Sauvage' },
    ]},
    { key: 'pvp', label: 'Autoriser le PvP', type: 'toggle', default: false },
    { key: 'pauseEmpty', label: 'Pause quand personne ne joue', type: 'toggle', default: true },
  ],
  'abiotic-factor': [
    { key: 'lootRespawn', label: 'Réapparition du loot dans le labo', type: 'toggle', default: true },
    { key: 'difficulty', label: 'Difficulté', type: 'select', default: 'Normal', options: [
      { value: 'Normal', label: 'Normale' },
      { value: 'Hard', label: 'Difficile' },
    ]},
    { key: 'dayLength', label: 'Durée du cycle jour/nuit', type: 'select', default: '1.0', options: [
      { value: '0.5', label: 'Journées 2x plus longues' },
      { value: '1.0', label: 'Normale' },
    ]},
  ],
  soulmask: [
    { key: 'pve', label: 'Mode PvE Coop (sans raids PvP)', type: 'toggle', default: true },
    { key: 'expMult', label: 'Multiplicateur d’XP', type: 'select', default: '2.0', options: [
      { value: '1.0', label: 'Normal (x1)' },
      { value: '2.0', label: 'Rapide (x2)' },
      { value: '3.0', label: 'Turbo (x3)' },
    ]},
    { key: 'harvestMult', label: 'Multiplicateur de récolte', type: 'select', default: '2.0', options: [
      { value: '1.0', label: 'Normal (x1)' },
      { value: '2.0', label: 'Double (x2)' },
      { value: '3.0', label: 'Triple (x3)' },
    ]},
  ],
  scum: [
    { key: 'lootMult', label: 'Abondance du loot', type: 'select', default: '2.0', options: [
      { value: '1.0', label: 'Normal (x1)' },
      { value: '2.0', label: 'Confort (x2)' },
      { value: '3.0', label: 'Abondant (x3)' },
      { value: '5.0', label: 'Méga loot (x5)' },
    ]},
    { key: 'mechs', label: 'Activer les Mechs sentinelles', type: 'toggle', default: true },
    { key: 'pvp', label: 'Autoriser le PvP', type: 'toggle', default: true },
  ],
  ets2: [
    { key: 'traffic', label: 'Trafic routier IA', type: 'toggle', default: true },
    { key: 'collisions', label: 'Collisions entre joueurs', type: 'toggle', default: true },
    { key: 'speedLimiter', label: 'Limiteur de vitesse 90 km/h', type: 'toggle', default: false },
    { key: 'modsOptional', label: 'Rendre les mods facultatifs', type: 'toggle', default: true },
  ],
  ats: [
    { key: 'traffic', label: 'Trafic routier IA', type: 'toggle', default: true },
    { key: 'collisions', label: 'Collisions entre joueurs', type: 'toggle', default: true },
    { key: 'speedLimiter', label: 'Limiteur de vitesse', type: 'toggle', default: false },
    { key: 'modsOptional', label: 'Rendre les mods facultatifs', type: 'toggle', default: true },
  ],
};

/**
 * Fallback traduit par catégorie pour que TOUS les 91 jeux aient toujours des réglages clairs
 */
const CATEGORY_FALLBACK_PRESETS = {
  Survie: [
    { key: 'pve', label: 'Mode Coop PvE (sans dégâts entre amis)', type: 'toggle', default: true },
    { key: 'difficulty', label: 'Difficulté générale', type: 'select', default: 'normal', options: [
      { value: 'easy', label: 'Facile (détente)' },
      { value: 'normal', label: 'Normale' },
      { value: 'hard', label: 'Difficile' },
    ]},
    { key: 'harvestMult', label: 'Multiplicateur de récolte / ressources', type: 'select', default: '1', options: [
      { value: '1', label: 'Normal (x1)' },
      { value: '2', label: 'Confort (x2)' },
      { value: '3', label: 'Rapide (x3)' },
    ]},
    { key: 'xpMult', label: 'Multiplicateur d’XP', type: 'select', default: '1', options: [
      { value: '1', label: 'Normal (x1)' },
      { value: '2', label: 'Rapide (x2)' },
      { value: '3', label: 'Turbo (x3)' },
    ]},
  ],
  Sandbox: [
    { key: 'gamemode', label: 'Mode de partie', type: 'select', default: 'survival', options: [
      { value: 'survival', label: 'Survie / Aventure' },
      { value: 'creative', label: 'Créatif / Libre' },
    ]},
    { key: 'difficulty', label: 'Difficulté', type: 'select', default: 'normal', options: [
      { value: 'easy', label: 'Facile' },
      { value: 'normal', label: 'Normale' },
      { value: 'hard', label: 'Difficile' },
    ]},
    { key: 'pvp', label: 'Combat entre joueurs (PvP)', type: 'toggle', default: false },
  ],
  Simulation: [
    { key: 'pauseEmpty', label: 'Pause quand personne ne joue', type: 'toggle', default: true },
    { key: 'difficulty', label: 'Difficulté / Réalisme', type: 'select', default: 'normal', options: [
      { value: 'easy', label: 'Facile' },
      { value: 'normal', label: 'Normale' },
      { value: 'hard', label: 'Réaliste / Difficile' },
    ]},
  ],
  Course: [
    { key: 'damage', label: 'Dégâts sur les véhicules', type: 'select', default: '50', options: [
      { value: '0', label: 'Désactivés (Fun)' },
      { value: '50', label: 'Réduits (50%)' },
      { value: '100', label: 'Réalistes (100%)' },
    ]},
    { key: 'laps', label: 'Nombre de tours par course', type: 'select', default: '5', options: [
      { value: '3', label: '3 tours (Rapide)' },
      { value: '5', label: '5 tours (Normal)' },
      { value: '10', label: '10 tours (Endurance)' },
      { value: '20', label: '20 tours (Grand Prix)' },
    ]},
    { key: 'weather', label: 'Météo dynamique / Pluie', type: 'toggle', default: false },
  ],
  'FPS & Action': [
    { key: 'friendlyFire', label: 'Tir allié (Friendly Fire)', type: 'toggle', default: false },
    { key: 'bots', label: 'Remplir avec des Bots IA', type: 'toggle', default: true },
    { key: 'difficulty', label: 'Difficulté des Bots / IA', type: 'select', default: 'normal', options: [
      { value: 'easy', label: 'Facile' },
      { value: 'normal', label: 'Normale' },
      { value: 'hard', label: 'Difficile' },
    ]},
  ],
};

/**
 * Profils 1-clic (Détente / Équilibré / Officiel / Hardcore)
 */
const QUICK_PROFILES_BY_GAME = {
  eco: [
    {
      id: 'chill',
      label: '🌿 Détente / Chill',
      desc: 'Récolte x3, Craft 2x moins cher & x4 plus vite, XP x4, Piles x5, Poids léger, sans fatigue ni animaux agressifs.',
      options: {
        collaboration: 'NoCollaboration', gameSpeed: 'Fast', growthRate: '3.0', craftResource: '0.5',
        craftTime: '0.25', skillCost: '0.25', stackSize: '5.0', weightMult: '0.5',
        hasMeteor: false, exhaustion: false, animals: 'None',
      },
    },
    {
      id: 'balanced',
      label: '⚖️ Équilibré Potes',
      desc: 'Récolte x2, XP x2, Craft x2, Piles x2, météorite 60 jours, sans fatigue : parfait pour 2–10 amis !',
      options: {
        collaboration: 'LowCollaboration', gameSpeed: 'Normal', growthRate: '2.0', craftResource: '1.0',
        craftTime: '0.5', skillCost: '0.5', stackSize: '2.0', weightMult: '0.5',
        hasMeteor: true, meteorDays: '60', exhaustion: false, animals: 'AttackNormally',
      },
    },
    {
      id: 'official',
      label: '🎮 Officiel Vanilla',
      desc: '100 % les paramètres d’origine d’Eco.',
      options: {
        collaboration: 'MediumCollaboration', gameSpeed: 'Normal', growthRate: '1.0', craftResource: '1.0',
        craftTime: '1.0', skillCost: '1.0', stackSize: '1.0', weightMult: '1.0',
        hasMeteor: true, meteorDays: '30', exhaustion: true, animals: 'AttackNormally',
      },
    },
    {
      id: 'hardcore',
      label: '🔥 Hardcore / Défi',
      desc: 'Météorite 15 jours, crafts chers, animaux agressifs, haute collaboration !',
      options: {
        collaboration: 'HighCollaboration', gameSpeed: 'Slow', growthRate: '1.0', craftResource: '1.5',
        craftTime: '1.0', skillCost: '1.5', stackSize: '1.0', weightMult: '1.0',
        hasMeteor: true, meteorDays: '15', exhaustion: true, animals: 'Aggressive',
      },
    },
  ],
  palworld: [
    {
      id: 'chill',
      label: '🌿 Détente / Chill',
      desc: 'XP x3, Récolte x3, Capture x2, œufs instantanés, pas de raids, rien perdu à la mort !',
      options: { expRate: '3.0', harvestRate: '3.0', captureRate: '2.0', workSpeed: '2.0', eggHatchHours: '0.0', raids: false, deathPenalty: 'None' },
    },
    {
      id: 'balanced',
      label: '⚖️ Équilibré Potes',
      desc: 'XP x2, Récolte x2, Capture x1.5, œufs 1h, raids actifs.',
      options: { expRate: '2.0', harvestRate: '2.0', captureRate: '1.5', workSpeed: '2.0', eggHatchHours: '1.0', raids: true, deathPenalty: 'Item' },
    },
    {
      id: 'official',
      label: '🎮 Officiel Vanilla',
      desc: 'Réglages officiels Palworld.',
      options: { expRate: '1.0', harvestRate: '1.0', captureRate: '1.0', workSpeed: '1.0', eggHatchHours: '2.0', raids: true, deathPenalty: 'Item' },
    },
    {
      id: 'hardcore',
      label: '🔥 Hardcore',
      desc: 'Tout perdre à la mort, raids actifs, progression x1.',
      options: { expRate: '1.0', harvestRate: '1.0', captureRate: '1.0', workSpeed: '1.0', eggHatchHours: '2.0', raids: true, deathPenalty: 'All' },
    },
  ],
  valheim: [
    {
      id: 'chill',
      label: '🌿 Détente / Chill',
      desc: 'Récolte x3, combat facile, portails avec minerais autorisés, pas de raids sur la base !',
      options: { resources: '3', combat: 'easy', deathPenalty: 'casual', portals: 'casual', raids: 'none' },
    },
    {
      id: 'balanced',
      label: '⚖️ Équilibré Potes',
      desc: 'Récolte x2, portails libres avec minerais, raids rares.',
      options: { resources: '2', combat: 'normal', deathPenalty: 'easy', portals: 'casual', raids: 'muchless' },
    },
    {
      id: 'official',
      label: '🎮 Officiel Vanilla',
      desc: 'L’expérience Viking originale.',
      options: { resources: '1', combat: 'normal', deathPenalty: 'normal', portals: 'normal', raids: 'normal' },
    },
    {
      id: 'hardcore',
      label: '🔥 Hardcore Viking',
      desc: 'Combats difficiles, récolte x1, perte totale à la mort.',
      options: { resources: '1', combat: 'hard', deathPenalty: 'hardcore', portals: 'normal', raids: 'more' },
    },
  ],
  'ark-se': [
    {
      id: 'chill',
      label: '🌿 Détente / Chill',
      desc: 'Récolte x5, Taming x10, XP x5, Œufs/Bébés x10, PvE, sans dégradation.',
      options: { harvestMult: '5', tamingMult: '10', xpMult: '5', eggHatchMult: '10', babyMatureMult: '10', matingInterval: '0.25', pve: true, noDecay: true },
    },
    {
      id: 'balanced',
      label: '⚖️ Équilibré Potes',
      desc: 'Récolte x3, Taming x5, XP x2, Œufs/Bébés x5, PvE.',
      options: { harvestMult: '3', tamingMult: '5', xpMult: '2', eggHatchMult: '5', babyMatureMult: '5', matingInterval: '0.5', pve: true, noDecay: true },
    },
    {
      id: 'official',
      label: '🎮 Officiel',
      desc: 'Récolte x1, Taming x1, XP x1.',
      options: { harvestMult: '1', tamingMult: '1', xpMult: '1', eggHatchMult: '1', babyMatureMult: '1', matingInterval: '1.0', pve: true },
    },
  ],
  'ark-sa': [
    {
      id: 'chill',
      label: '🌿 Détente / Chill',
      desc: 'Récolte x5, Taming x10, XP x5, Œufs/Bébés x10, PvE, Crossplay.',
      options: { harvestMult: '5', tamingMult: '10', xpMult: '5', eggHatchMult: '10', babyMatureMult: '10', matingInterval: '0.25', pve: true, noDecay: true, crossplay: true },
    },
    {
      id: 'balanced',
      label: '⚖️ Équilibré Potes',
      desc: 'Récolte x3, Taming x5, XP x2, Œufs/Bébés x5, PvE.',
      options: { harvestMult: '3', tamingMult: '5', xpMult: '2', eggHatchMult: '5', babyMatureMult: '5', matingInterval: '0.5', pve: true, noDecay: true, crossplay: true },
    },
    {
      id: 'official',
      label: '🎮 Officiel',
      desc: 'Réglages officiels x1.',
      options: { harvestMult: '1', tamingMult: '1', xpMult: '1', eggHatchMult: '1', babyMatureMult: '1', matingInterval: '1.0', pve: true },
    },
  ],
  'v-rising': [
    {
      id: 'chill',
      label: '🌿 Détente / Chill',
      desc: 'PvE, Récolte x3, Piles x5, Craft x4, téléportation libre avec ressources !',
      options: { mode: 'StandardPvE', lootMult: '3.0', stackMult: '5.0', craftSpeed: '4.0', teleportBound: true },
    },
    {
      id: 'balanced',
      label: '⚖️ Équilibré Potes',
      desc: 'PvE, Récolte x2, Piles x2, Craft x2, téléportation libre.',
      options: { mode: 'StandardPvE', lootMult: '2.0', stackMult: '2.0', craftSpeed: '2.0', teleportBound: true },
    },
    {
      id: 'official',
      label: '🎮 Officiel',
      desc: 'PvE classique x1.',
      options: { mode: 'StandardPvE', lootMult: '1.0', stackMult: '1.0', craftSpeed: '1.0', teleportBound: false },
    },
  ],
  '7-days-to-die': [
    {
      id: 'chill',
      label: '🌿 Détente / Chill',
      desc: 'Zombies faciles, XP 200%, Loot 200%, rien perdu à la mort, sans Lune de Sang.',
      options: { difficulty: '1', xpMult: '200', lootAbundance: '200', bloodMoonFreq: '0', dropOnDeath: '0' },
    },
    {
      id: 'balanced',
      label: '⚖️ Équilibré Potes',
      desc: 'Normal, XP 150%, Loot 150%, Horde tous les 14 jours.',
      options: { difficulty: '2', xpMult: '150', lootAbundance: '150', bloodMoonFreq: '14', dropOnDeath: '1' },
    },
    {
      id: 'official',
      label: '🎮 Classique',
      desc: 'Nomade, XP 100%, Horde tous les 7 jours.',
      options: { difficulty: '2', xpMult: '100', lootAbundance: '100', bloodMoonFreq: '7', dropOnDeath: '1' },
    },
  ],
  'minecraft-java': [
    {
      id: 'chill',
      label: '🌿 Survie Chill',
      desc: 'Survie Facile, sans PvP entre potes, spawn libre.',
      options: { gamemode: 'survival', difficulty: 'easy', pvp: false, spawnProtection: '0' },
    },
    {
      id: 'balanced',
      label: '⚖️ Survie Classique',
      desc: 'Survie Normale avec PvP actif.',
      options: { gamemode: 'survival', difficulty: 'normal', pvp: true, spawnProtection: '0' },
    },
    {
      id: 'creative',
      label: '🧱 Créatif Libre',
      desc: 'Mode Créatif Paisible pour construire sans limite !',
      options: { gamemode: 'creative', difficulty: 'peaceful', pvp: false, spawnMonsters: false },
    },
    {
      id: 'hardcore',
      label: '🔥 Hardcore',
      desc: 'Survie Difficile avec 1 seule vie !',
      options: { gamemode: 'survival', difficulty: 'hard', pvp: true, hardcore: true },
    },
  ],
};

function enrichGameWithPresets(game) {
  const quickProfiles = QUICK_PROFILES_BY_GAME[game.id] || null;
  // Priorité aux fiches complètes de GAME_EXTRA_PRESETS (toutes les cartes + options complètes)
  if (GAME_EXTRA_PRESETS[game.id]) {
    return {
      ...game,
      extraOptions: GAME_EXTRA_PRESETS[game.id],
      ...(quickProfiles ? { quickProfiles } : {}),
    };
  }
  if (Array.isArray(game.extraOptions) && game.extraOptions.length > 0) {
    return quickProfiles ? { ...game, quickProfiles } : game;
  }
  const byCat = CATEGORY_FALLBACK_PRESETS[game.category] || [];
  return { ...game, extraOptions: byCat, ...(quickProfiles ? { quickProfiles } : {}) };
}

module.exports = {
  enrichGameWithPresets,
};
