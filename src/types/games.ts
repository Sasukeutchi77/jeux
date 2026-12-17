export type GameId =
  | 'checkers'
  | 'uno'
  | 'chess'
  | 'connect4'
  | 'othello'
  | 'battleship'
  | 'domino'
  | 'yams'
  | '2048'
  | 'minesweeper'
  | 'memory'
  | 'snake'
  | 'ludo'
  | 'awale'
  | 'motus'
  | 'breakout'
  | 'tictactoe'
  | 'gomoku'
  | 'dotsboxes'
  | 'nim'
  | 'chomp'
  | 'blackjack'
  | 'solitaire'
  | 'warcard'
  | 'rps'
  | 'dice421'
  | 'sudoku'
  | 'mastermind'
  | 'fifteen'
  | 'simon'
  | 'hangman'
  | 'tetris'
  | 'pong'
  | 'flappy'
  | 'whackamole'
  | 'spaceshooter'
  | 'quoridor'
  | 'backgammon'
  | 'hex'
  | 'poker'
  | 'hearts'
  | 'bluff'
  | 'petitbac'
  | 'quiz'
  | 'billiards'
  | 'airhockey'
  | 'coupletruth'
  | 'couplesync'
  | 'couplewho'
  | 'lovetrail';

export type GameCategory = 'plateau' | 'cartes-des' | 'puzzles' | 'arcade' | 'couples';

export type GameMode = 'ai' | 'local' | 'solo' | 'online';

export interface GameMetadata {
  id: GameId;
  title: string;
  subtitle: string;
  category: GameCategory;
  categoryLabel: string;
  playersLabel: string;
  durationLabel: string;
  modes: GameMode[];
  maxOnlinePlayers?: number;
  hasDifficulty?: boolean;
  accentColor: string;
  rules: string[];
  controlsHint: string;
}

export const GAMES_CATALOG: GameMetadata[] = [
  {
    id: 'checkers',
    title: 'Dames',
    subtitle: 'Captures en chaîne, indice tactique et promotion en dame sur damier 8×8.',
    category: 'plateau',
    categoryLabel: 'Plateau',
    playersLabel: 'IA · 2J · En ligne',
    durationLabel: '5 min',
    modes: ['ai', 'local', 'online'],
    maxOnlinePlayers: 2,
    hasDifficulty: true,
    accentColor: '#F59E0B',
    rules: [
      'Déplacez vos pions en diagonale sur les cases sombres.',
      'La prise est obligatoire : enchaînez les sauts si plusieurs captures sont possibles.',
      'Atteignez la dernière rangée pour couronner votre pion en Dame.'
    ],
    controlsHint: 'Cliquer sur un pion puis sur une case surlignée'
  },
  {
    id: 'uno',
    title: 'UNO',
    subtitle: 'Défaussez vos cartes, lancez des +4 et criez UNO avant vos adversaires.',
    category: 'cartes-des',
    categoryLabel: 'Cartes & Dés',
    playersLabel: 'Bots · En ligne',
    durationLabel: '4 min',
    modes: ['ai', 'online'],
    maxOnlinePlayers: 2,
    hasDifficulty: true,
    accentColor: '#EF4444',
    rules: [
      'Jouez une carte de la même couleur ou du même symbole que la pile centrale.',
      'Utilisez Passer, Inversion, +2, Joker Couleur et +4 pour ralentir la table.',
      'Appuyez sur le bouton UNO ! lorsqu’il vous reste 1 ou 2 cartes sous peine de pénalité.'
    ],
    controlsHint: 'Cliquer une carte surlignée pour jouer ou sur la pioche'
  },
  {
    id: 'chess',
    title: 'Échecs',
    subtitle: 'Règles complètes avec roque, en passant, choix de promotion et historique.',
    category: 'plateau',
    categoryLabel: 'Plateau',
    playersLabel: 'IA · 2J · En ligne',
    durationLabel: '10 min',
    modes: ['ai', 'local', 'online'],
    maxOnlinePlayers: 2,
    hasDifficulty: true,
    accentColor: '#10B981',
    rules: [
      'Toutes les pièces respectent les déplacements officiels, y compris le roque et la prise en passant.',
      'Lorsqu’un pion atteint la dernière rangée, choisissez votre pièce de promotion.',
      'Mettez le Roi adverse échec et mat pour remporter la partie.'
    ],
    controlsHint: 'Cliquer une pièce puis une case valide'
  },
  {
    id: 'connect4',
    title: 'Puissance 4',
    subtitle: 'Alignez quatre jetons avant votre adversaire en solo, local ou en direct.',
    category: 'plateau',
    categoryLabel: 'Plateau',
    playersLabel: 'IA · 2J · En ligne',
    durationLabel: '2 min',
    modes: ['ai', 'local', 'online'],
    maxOnlinePlayers: 2,
    hasDifficulty: true,
    accentColor: '#3B82F6',
    rules: [
      'Choisissez une colonne pour y laisser tomber votre jeton jusqu’au bas.',
      'Bloquez les menaces adverses tout en préparant vos doubles alignements.',
      'Le premier joueur à aligner 4 jetons gagne la manche.'
    ],
    controlsHint: 'Cliquer sur une colonne pour déposer un jeton'
  },
  {
    id: 'othello',
    title: 'Othello',
    subtitle: 'Encadrez et retournez les pions adverses avec jauge de contrôle territorial.',
    category: 'plateau',
    categoryLabel: 'Plateau',
    playersLabel: 'IA · 2J · En ligne',
    durationLabel: '5 min',
    modes: ['ai', 'local', 'online'],
    maxOnlinePlayers: 2,
    hasDifficulty: true,
    accentColor: '#10B981',
    rules: [
      'Placez un pion de manière à encadrer au moins une ligne de pions adverses.',
      'Tous les pions encadrés se retournent instantanément à votre couleur.',
      'Les coins du plateau sont stratégiques car ils ne peuvent jamais être repris.'
    ],
    controlsHint: 'Cliquer sur une case marquée pour retourner les pions'
  },
  {
    id: 'ludo',
    title: 'Ludo (Petits Chevaux)',
    subtitle: 'Faites le tour du plateau avec vos 4 pions et entrez dans votre maison.',
    category: 'plateau',
    categoryLabel: 'Plateau',
    playersLabel: 'IA · 2J Local',
    durationLabel: '6 min',
    modes: ['ai', 'local'],
    hasDifficulty: true,
    accentColor: '#F59E0B',
    rules: [
      'Lancez le dé : obtenez un 6 pour sortir un pion de votre écurie (ou rejouer).',
      'Atterrir sur un pion adverse hors case étoile le renvoie dans sa base.',
      'Le premier joueur à mener ses 4 pions au centre gagne la course.'
    ],
    controlsHint: 'Lancer le dé puis cliquer sur le pion en surbrillance'
  },
  {
    id: 'awale',
    title: 'Awalé',
    subtitle: 'Jeu traditionnel de semailles et captures de graines dans 12 greniers.',
    category: 'plateau',
    categoryLabel: 'Plateau',
    playersLabel: 'IA · 2J · En ligne',
    durationLabel: '5 min',
    modes: ['ai', 'local', 'online'],
    maxOnlinePlayers: 2,
    hasDifficulty: true,
    accentColor: '#D97706',
    rules: [
      'Choisissez une de vos 6 cases pour semer ses graines une par une dans le sens anti-horaire.',
      'Si la dernière graine tombe chez l’adversaire et porte la case à 2 ou 3 graines, vous les capturez.',
      'Capturez le plus de graines (25+ pour gagner immédiatement).'
    ],
    controlsHint: 'Cliquer sur une de vos cases non vides pour semer'
  },
  {
    id: 'battleship',
    title: 'Bataille Navale',
    subtitle: 'Positionnez votre flotte et coulez les navires ennemis sur grille 10×10.',
    category: 'plateau',
    categoryLabel: 'Plateau',
    playersLabel: 'Contre l’IA',
    durationLabel: '6 min',
    modes: ['ai'],
    hasDifficulty: true,
    accentColor: '#06B6D4',
    rules: [
      'Placez vos 5 navires manuellement ou aléatoirement avant la bataille.',
      'Tirez à tour de rôle sur la grille radar ennemie pour repérer la flotte.',
      'Coulez les 5 bâtiments adverses avant que les vôtres ne sombrent.'
    ],
    controlsHint: 'Cliquer sur la grille pour placer ou cibler une case'
  },
  {
    id: 'domino',
    title: 'Domino',
    subtitle: 'Enchaînez vos tuiles double-six et videz votre main avant l’adversaire.',
    category: 'cartes-des',
    categoryLabel: 'Cartes & Dés',
    playersLabel: 'IA · En ligne',
    durationLabel: '4 min',
    modes: ['ai', 'online'],
    maxOnlinePlayers: 2,
    hasDifficulty: true,
    accentColor: '#F59E0B',
    rules: [
      'Posez un domino correspondant à l’une des deux extrémités de la chaîne.',
      'Si vous ne pouvez pas jouer, piochez dans la réserve jusqu’à trouver une tuile.',
      'Le premier à poser sa dernière tuile remporte les points restants.'
    ],
    controlsHint: 'Cliquer sur une tuile jouable puis choisir le côté'
  },
  {
    id: 'yams',
    title: 'Yams',
    subtitle: 'Lancez 5 dés, verrouillez vos combinaisons et dominez la feuille.',
    category: 'cartes-des',
    categoryLabel: 'Cartes & Dés',
    playersLabel: 'Solo · IA · 2J',
    durationLabel: '6 min',
    modes: ['ai', 'local', 'solo'],
    hasDifficulty: true,
    accentColor: '#EC4899',
    rules: [
      'Jusqu’à 3 lancers par tour : cliquez sur les dés à conserver entre chaque lancer.',
      'Inscrivez votre score dans l’une des 13 catégories (Brelan, Full, Carré, Suite, Yams...).',
      'Atteignez 63 points dans la section supérieure pour obtenir le bonus de +35 pts.'
    ],
    controlsHint: 'Cliquer sur les dés pour les garder · Cliquer une ligne pour scorer'
  },
  {
    id: 'motus',
    title: 'Motus FR',
    subtitle: 'Devinez le mot français secret en 6 essais avec indices couleur.',
    category: 'puzzles',
    categoryLabel: 'Puzzles',
    playersLabel: 'Solo',
    durationLabel: '3 min',
    modes: ['solo'],
    accentColor: '#10B981',
    rules: [
      'Proposez un mot français de 5 lettres à chaque ligne.',
      'Vert : lettre bien placée · Orange : présente ailleurs · Gris : absente.',
      'Enchaînez les victoires pour faire grimper votre série.'
    ],
    controlsHint: 'Clavier physique ou clavier visuel AZERTY'
  },
  {
    id: '2048',
    title: '2048',
    subtitle: 'Fusionnez les tuiles numériques pour atteindre le mythique 2048.',
    category: 'puzzles',
    categoryLabel: 'Puzzles',
    playersLabel: 'Solo',
    durationLabel: '4 min',
    modes: ['solo'],
    accentColor: '#F59E0B',
    rules: [
      'Faites glisser toutes les tuiles dans une direction (flèches ou glissement).',
      'Deux tuiles de même valeur fusionnent en doublant leur nombre.',
      'Continuez à combiner pour atteindre 2048 et battre votre record.'
    ],
    controlsHint: 'Flèches du clavier · ZQSD · Glissement tactile'
  },
  {
    id: 'minesweeper',
    title: 'Démineur',
    subtitle: 'Dévoilez la grille par déduction logique sans déclencher de mine.',
    category: 'puzzles',
    categoryLabel: 'Puzzles',
    playersLabel: 'Solo',
    durationLabel: '4 min',
    modes: ['solo'],
    hasDifficulty: true,
    accentColor: '#EF4444',
    rules: [
      'Chaque chiffre indique exactement combien de mines touchent cette case.',
      'Utilisez le clic droit (ou le mode Drapeau) pour marquer les mines suspectées.',
      'Le premier clic est toujours sûr et ouvre une zone dégagée.'
    ],
    controlsHint: 'Clic gauche Révéler · Clic droit ou bouton Drapeau'
  },
  {
    id: 'memory',
    title: 'Memory',
    subtitle: 'Retrouvez toutes les paires de symboles en un minimum de coups.',
    category: 'puzzles',
    categoryLabel: 'Puzzles',
    playersLabel: 'Solo ou 2 Joueurs',
    durationLabel: '3 min',
    modes: ['solo', 'local'],
    accentColor: '#8B5CF6',
    rules: [
      'Retournez deux cartes par tour pour révéler leurs emblèmes.',
      'Une paire identique reste visible et vous rapporte un point.',
      'En mode 2 Joueurs, une paire trouvée vous offre un tour supplémentaire.'
    ],
    controlsHint: 'Cliquer sur deux cartes pour tester une paire'
  },
  {
    id: 'snake',
    title: 'Snake',
    subtitle: 'Collectez les pommes et fruits dorés x3 en accélérant dans l’arène.',
    category: 'arcade',
    categoryLabel: 'Arcade',
    playersLabel: 'Solo',
    durationLabel: '3 min',
    modes: ['solo'],
    hasDifficulty: true,
    accentColor: '#10B981',
    rules: [
      'Dirigez le serpent vers les fruits pour allonger votre corps et marquer des points.',
      'Attrapez le fruit doré temporaire avant sa disparition pour +30 points bonus.',
      'Sans murs traverse les bords ; Moyen, Rapide et Extrême accélèrent avec des murs mortels.'
    ],
    controlsHint: 'Flèches · ZQSD · Ou croix directionnelle tactile'
  },
  {
    id: 'breakout',
    title: 'Casse-Briques',
    subtitle: 'Faites rebondir la balle, brisez les briques blindées et attrapez les bonus.',
    category: 'arcade',
    categoryLabel: 'Arcade',
    playersLabel: 'Solo',
    durationLabel: '4 min',
    modes: ['solo'],
    accentColor: '#3B82F6',
    rules: [
      'Déplacez la raquette à la souris, au doigt ou au clavier pour renvoyer la balle.',
      'Brisez toutes les briques de la vague pour passer au niveau suivant.',
      'Collectez les capsules bonus (raquette large, points bonus) qui tombent.'
    ],
    controlsHint: 'Souris / Doigt sur l’arène · Flèches Gauche/Droite'
  },
  {
    id: 'tictactoe',
    title: 'Morpion',
    subtitle: 'Alignez trois symboles X ou O sur plateau ardoise & acajou avant votre adversaire.',
    category: 'plateau',
    categoryLabel: 'Plateau',
    playersLabel: 'IA · 2J · En ligne',
    durationLabel: '1 min',
    modes: ['ai', 'local', 'online'],
    maxOnlinePlayers: 2,
    hasDifficulty: true,
    accentColor: '#38BDF8',
    rules: [
      'Placez tour à tour votre marque (X ou O) sur une case libre du damier 3×3.',
      'Alignez 3 symboles en ligne, colonne ou diagonale pour gagner la manche.',
      'Enchaînez plusieurs manches pour suivre votre score contre l’IA ou un ami.'
    ],
    controlsHint: 'Cliquer sur une case libre pour poser votre symbole'
  },
  {
    id: 'gomoku',
    title: 'Gomoku (5 en ligne)',
    subtitle: 'Posez vos pierres noires et blanches sur goban 13×13 et alignez cinq pierres.',
    category: 'plateau',
    categoryLabel: 'Plateau',
    playersLabel: 'IA · 2J · En ligne',
    durationLabel: '5 min',
    modes: ['ai', 'local', 'online'],
    maxOnlinePlayers: 2,
    hasDifficulty: true,
    accentColor: '#D97706',
    rules: [
      'À tour de rôle, posez une pierre sur n’importe quelle intersection libre du goban 13×13.',
      'Créez des menaces croisées tout en bloquant les alignements adverses.',
      'Le premier joueur à aligner exactement 5 pierres ou plus remporte la partie.'
    ],
    controlsHint: 'Cliquer sur une intersection pour déposer une pierre'
  },
  {
    id: 'dotsboxes',
    title: 'Pipopipette',
    subtitle: 'Reliez les points pour fermer des carrés, marquer vos initiales et rejouer.',
    category: 'plateau',
    categoryLabel: 'Plateau',
    playersLabel: 'IA · 2J · En ligne',
    durationLabel: '4 min',
    modes: ['ai', 'local', 'online'],
    maxOnlinePlayers: 2,
    hasDifficulty: true,
    accentColor: '#EC4899',
    rules: [
      'Tracez un segment entre deux points voisins à chaque tour.',
      'Dès que vous fermez le quatrième côté d’un carré, vous le capturez et rejouez aussitôt.',
      'Celui qui possède le plus de carrés une fois la grille remplie l’emporte.'
    ],
    controlsHint: 'Cliquer entre deux points pour tracer un segment'
  },
  {
    id: 'nim',
    title: 'Bâtonnets (Nim)',
    subtitle: 'Retirez 1, 2 ou 3 allumettes par rangée : évitez de prendre la dernière !',
    category: 'plateau',
    categoryLabel: 'Plateau',
    playersLabel: 'IA · 2J · En ligne',
    durationLabel: '2 min',
    modes: ['ai', 'local', 'online'],
    maxOnlinePlayers: 2,
    hasDifficulty: true,
    accentColor: '#F59E0B',
    rules: [
      'À votre tour, choisissez une rangée et retirez entre 1 et 3 allumettes disponibles.',
      'Le joueur contraint de retirer la toute dernière allumette du plateau perd la manche.',
      'Anticipez le reste sur chaque rangée pour piéger votre adversaire.'
    ],
    controlsHint: 'Cliquer sur une allumette ou utiliser les boutons de retrait'
  },
  {
    id: 'chomp',
    title: 'Tablette Chomp',
    subtitle: 'Croquez la tablette de chocolat sans jamais devoir avaler le carré pimenté !',
    category: 'plateau',
    categoryLabel: 'Plateau',
    playersLabel: 'IA · 2J · En ligne',
    durationLabel: '2 min',
    modes: ['ai', 'local', 'online'],
    maxOnlinePlayers: 2,
    hasDifficulty: true,
    accentColor: '#B45309',
    rules: [
      'Cliquez sur un carré de chocolat pour croquer celui-ci ainsi que tous ceux en bas à droite.',
      'Le carré rouge pimenté tout en haut à gauche est toxique.',
      'Le joueur forcé de croquer le dernier carré pimenté perd immédiatement.'
    ],
    controlsHint: 'Survoler pour prévisualiser la coupe · Cliquer pour croquer'
  },
  {
    id: 'blackjack',
    title: 'Blackjack 21',
    subtitle: 'Approchez 21 sans dépasser face au croupier sur tapis vert de casino.',
    category: 'cartes-des',
    categoryLabel: 'Cartes & Dés',
    playersLabel: 'Solo vs Croupier',
    durationLabel: '3 min',
    modes: ['solo'],
    accentColor: '#10B981',
    rules: [
      'Misez vos jetons puis tirez des cartes (Carte) ou arrêtez-vous (Rester).',
      'Les figures valent 10, l’As vaut 1 ou 11 automatiquement selon votre main.',
      'Le croupier tire jusqu’à 17 ; faites mieux que lui sans dépasser 21.'
    ],
    controlsHint: 'Choisir une mise puis Carte / Rester / Doubler'
  },
  {
    id: 'solitaire',
    title: 'Solitaire Klondike',
    subtitle: 'Triez les 52 cartes par couleur de l’As au Roi sur sept colonnes.',
    category: 'cartes-des',
    categoryLabel: 'Cartes & Dés',
    playersLabel: 'Solo',
    durationLabel: '8 min',
    modes: ['solo'],
    accentColor: '#10B981',
    rules: [
      'Empilez les cartes sur le tableau en ordre décroissant et couleurs alternées (Rouge/Noir).',
      'Montez les 4 fondations par famille de l’As jusqu’au Roi.',
      'Piochez dans le talon et double-cliquez une carte pour l’envoyer vite en fondation.'
    ],
    controlsHint: 'Cliquer une carte puis sa destination · Clic sur pioche'
  },
  {
    id: 'warcard',
    title: 'La Bataille',
    subtitle: 'Tirez votre carte en simultané et remportez les batailles en cascade.',
    category: 'cartes-des',
    categoryLabel: 'Cartes & Dés',
    playersLabel: 'IA · En ligne',
    durationLabel: '3 min',
    modes: ['ai', 'online'],
    maxOnlinePlayers: 2,
    accentColor: '#EF4444',
    rules: [
      'Chaque joueur possède la moitié du paquet de 52 cartes mélangé.',
      'À chaque manche, la carte la plus haute remporte le pli (As le plus fort).',
      'En cas d’égalité, c’est Bataille ! Chaque joueur pose une carte cachée puis une face visible.'
    ],
    controlsHint: 'Cliquer sur « Tirer une carte » à chaque pli'
  },
  {
    id: 'rps',
    title: 'Chifoumi',
    subtitle: 'Duel Pierre-Feuille-Ciseaux en 5 points avec lecture tactique et mode direct.',
    category: 'cartes-des',
    categoryLabel: 'Cartes & Dés',
    playersLabel: 'IA · En ligne',
    durationLabel: '2 min',
    modes: ['ai', 'online'],
    maxOnlinePlayers: 2,
    hasDifficulty: true,
    accentColor: '#8B5CF6',
    rules: [
      'La Pierre écrase les Ciseaux, les Ciseaux coupent la Feuille, la Feuille enveloppe la Pierre.',
      'Choisissez votre signe secrètement puis révélez simultanément avec l’adversaire.',
      'Le premier joueur à remporter 5 manches gagne la rencontre.'
    ],
    controlsHint: 'Cliquer sur Pierre, Feuille ou Ciseaux'
  },
  {
    id: 'dice421',
    title: '421 (Dés)',
    subtitle: 'Jeu français mythique à 3 dés : formez le 4-2-1, les fiches ou les baraques !',
    category: 'cartes-des',
    categoryLabel: 'Cartes & Dés',
    playersLabel: 'IA · 2J Local',
    durationLabel: '4 min',
    modes: ['ai', 'local'],
    hasDifficulty: true,
    accentColor: '#F59E0B',
    rules: [
      'Jusqu’à 3 lancers par tour en verrouillant les dés de votre choix après le premier lancer.',
      'Le 4-2-1 est imbattable, suivi des As (1-1-X), des Brelans (6-6-6...) et des Suites.',
      'Remportez le plus de manches sur 5 duels pour décrocher la coupe.'
    ],
    controlsHint: 'Lancer les dés · Cliquer un dé pour le verrouiller · Valider'
  },
  {
    id: 'sudoku',
    title: 'Sudoku 9×9',
    subtitle: 'Complétez les 81 cases de 1 à 9 sans doublon sur chaque ligne, colonne et bloc.',
    category: 'puzzles',
    categoryLabel: 'Puzzles',
    playersLabel: 'Solo',
    durationLabel: '7 min',
    modes: ['solo'],
    hasDifficulty: true,
    accentColor: '#3B82F6',
    rules: [
      'Remplissez chaque case vide avec un chiffre de 1 à 9.',
      'Chaque ligne, colonne et carré 3×3 ne doit contenir chaque chiffre qu’une seule fois.',
      'Utilisez le mode Notes ou le pavé numérique pour résoudre sans erreur.'
    ],
    controlsHint: 'Cliquer une case puis un chiffre (ou touches 1–9 / Suppr)'
  },
  {
    id: 'mastermind',
    title: 'Mastermind',
    subtitle: 'Percez la combinaison secrète de 4 pions colorés grâce aux fiches indices.',
    category: 'puzzles',
    categoryLabel: 'Puzzles',
    playersLabel: 'Solo',
    durationLabel: '4 min',
    modes: ['solo'],
    hasDifficulty: true,
    accentColor: '#EC4899',
    rules: [
      'Composez une rangée de 4 couleurs parmi 6 teintes disponibles.',
      'Pion noir : couleur exacte à la bonne place · Pion blanc : bonne couleur mal placée.',
      'Trouvez le code secret en 6 à 10 tentatives selon le niveau choisi.'
    ],
    controlsHint: 'Choisir les couleurs puis cliquer sur « Valider la ligne »'
  },
  {
    id: 'fifteen',
    title: 'Taquin 15',
    subtitle: 'Faites coulisser les 15 carreaux de bois numérotés pour reconstituer l’ordre.',
    category: 'puzzles',
    categoryLabel: 'Puzzles',
    playersLabel: 'Solo',
    durationLabel: '3 min',
    modes: ['solo'],
    accentColor: '#D97706',
    rules: [
      'Faites glisser n’importe quelle tuile adjacente à la case vide.',
      'Alignez les nombres de 1 à 15 de gauche à droite et de haut en bas.',
      'Terminez en un minimum de déplacements pour battre votre record.'
    ],
    controlsHint: 'Cliquer une tuile voisine du trou · Ou utiliser les flèches'
  },
  {
    id: 'simon',
    title: 'Simon Musical',
    subtitle: 'Mémorisez et reproduisez des séquences lumineuses et sonores toujours plus longues.',
    category: 'puzzles',
    categoryLabel: 'Puzzles',
    playersLabel: 'Solo',
    durationLabel: '3 min',
    modes: ['solo'],
    accentColor: '#10B981',
    rules: [
      'Observez et écoutez la console allumer ses 4 cadrans dans l’ordre.',
      'Répétez exactement la séquence en appuyant sur les touches colorées.',
      'Chaque tour réussi allonge la mélodie d’une note supplémentaire.'
    ],
    controlsHint: 'Cliquer sur les 4 cadrans lumineux dans le bon ordre'
  },
  {
    id: 'hangman',
    title: 'Le Pendu FR',
    subtitle: 'Déchiffrez des mots français variés lettre par lettre avant la 7e erreur.',
    category: 'puzzles',
    categoryLabel: 'Puzzles',
    playersLabel: 'Solo',
    durationLabel: '2 min',
    modes: ['solo'],
    accentColor: '#F59E0B',
    rules: [
      'Utilisez le thème affiché comme indice et proposez des lettres.',
      'Chaque lettre absente ajoute un trait sur le dessin à l’ardoise.',
      'Trouvez tout le mot avant 7 erreurs pour enchaîner la série.'
    ],
    controlsHint: 'Clavier visuel AZERTY ou clavier physique'
  },
  {
    id: 'tetris',
    title: 'Blocs (Tetris)',
    subtitle: 'Empilez, pivotez et complétez des lignes avec les 7 tétriminos néon.',
    category: 'arcade',
    categoryLabel: 'Arcade',
    playersLabel: 'Solo',
    durationLabel: '5 min',
    modes: ['solo'],
    accentColor: '#06B6D4',
    rules: [
      'Déplacez et pivotez les pièces qui tombent pour former des lignes complètes.',
      'Compléter plusieurs lignes d’un coup multiplie les points et la vitesse augmente.',
      'Utilisez la chute directe (Espace) pour poser instantanément la pièce sur son ombre.'
    ],
    controlsHint: 'Flèches · Haut/W Pivoter · Espace Chute · Boutons tactiles'
  },
  {
    id: 'pong',
    title: 'Pong Rétro',
    subtitle: 'Duel de tennis électronique sur table lumineuse avec effets et trajectoires.',
    category: 'arcade',
    categoryLabel: 'Arcade',
    playersLabel: 'IA · 2J Local',
    durationLabel: '3 min',
    modes: ['ai', 'local'],
    hasDifficulty: true,
    accentColor: '#38BDF8',
    rules: [
      'Renvoyez la balle avec votre raquette et donnez-lui de l’angle sur les bords.',
      'La balle accélère progressivement à chaque échange.',
      'Le premier à atteindre 7 points remporte le match.'
    ],
    controlsHint: 'Souris/Doigt ou Flèches (J2 : I/K en local)'
  },
  {
    id: 'flappy',
    title: 'Ailes d’Or',
    subtitle: 'Traversez les colonnades métalliques au rythme de battements précis.',
    category: 'arcade',
    categoryLabel: 'Arcade',
    playersLabel: 'Solo',
    durationLabel: '2 min',
    modes: ['solo'],
    accentColor: '#FACC15',
    rules: [
      'Appuyez, cliquez ou pressez Espace pour donner une impulsion vers le haut.',
      'Passez entre les pylônes sans toucher ni les obstacles ni le sol.',
      'Chaque passage rapporte +1 point pour viser la médaille d’or.'
    ],
    controlsHint: 'Cliquer / Toucher l’écran / Barre Espace'
  },
  {
    id: 'whackamole',
    title: 'Taupe Express',
    subtitle: 'Réflexes purs : touchez les taupes dorées en 30 secondes sans toucher les bombes.',
    category: 'arcade',
    categoryLabel: 'Arcade',
    playersLabel: 'Solo',
    durationLabel: '1 min',
    modes: ['solo'],
    accentColor: '#F97316',
    rules: [
      'Cliquez sur les taupes dès qu’elles sortent de leur terrier (+10 pts, +25 pts pour les dorées).',
      'Évitez absolument les bombes rouges qui vous retirent 20 points.',
      'Faites le score maximum avant la fin des 30 secondes.'
    ],
    controlsHint: 'Cliquer ou toucher rapidement les terriers actifs'
  },
  {
    id: 'spaceshooter',
    title: 'Tir Spatial',
    subtitle: 'Pilotez votre chasseur stellaire et détruisez les vagues d’astéroïdes.',
    category: 'arcade',
    categoryLabel: 'Arcade',
    playersLabel: 'Solo',
    durationLabel: '4 min',
    modes: ['solo'],
    accentColor: '#8B5CF6',
    rules: [
      'Dirigez le vaisseau horizontalement à la souris, au doigt ou aux flèches.',
      'Les canons laser tirent automatiquement sur les astéroïdes et drones ennemis.',
      'Évitez toute collision et détruisez les menaces avant qu’elles ne percent vos boucliers.'
    ],
    controlsHint: 'Souris / Doigt / Flèches Gauche-Droite'
  },
  {
    id: 'quoridor',
    title: 'Quoridor',
    subtitle: 'Atteignez la ligne opposée en posant des barrières en bois pour freiner l’adversaire.',
    category: 'plateau',
    categoryLabel: 'Plateau',
    playersLabel: 'IA · 2J · En ligne',
    durationLabel: '5 min',
    modes: ['ai', 'local', 'online'],
    maxOnlinePlayers: 2,
    hasDifficulty: true,
    accentColor: '#D97706',
    rules: [
      'À votre tour, déplacez votre pion d’une case orthogonale ou posez une barrière de 2 cases.',
      'Vous pouvez sauter par-dessus le pion adverse s’il se trouve juste devant vous.',
      'Il est interdit d’enfermer totalement un joueur : un chemin vers la sortie doit toujours exister.'
    ],
    controlsHint: 'Choisir Déplacer ou Mur puis toucher le plateau'
  },
  {
    id: 'backgammon',
    title: 'Backgammon',
    subtitle: 'Course tactique sur 24 flèches : capturez les pions isolés et sortez vos 15 dames.',
    category: 'plateau',
    categoryLabel: 'Plateau',
    playersLabel: 'IA · 2J · En ligne',
    durationLabel: '8 min',
    modes: ['ai', 'local', 'online'],
    maxOnlinePlayers: 2,
    hasDifficulty: true,
    accentColor: '#B45309',
    rules: [
      'Lancez les 2 dés et avancez vos pions selon les valeurs obtenues (double = 4 coups).',
      'Atterrir sur une flèche contenant un seul pion adverse l’envoie sur la barre centrale.',
      'Une fois vos 15 pions ramenés dans votre jan intérieur, sortez-les tous pour gagner.'
    ],
    controlsHint: 'Lancer les dés puis toucher un pion puis sa flèche cible'
  },
  {
    id: 'hex',
    title: 'Hex (Ponts)',
    subtitle: 'Reliez vos deux bords opposés sur un damier hexagonal sans égalité possible.',
    category: 'plateau',
    categoryLabel: 'Plateau',
    playersLabel: 'IA · 2J · En ligne',
    durationLabel: '4 min',
    modes: ['ai', 'local', 'online'],
    maxOnlinePlayers: 2,
    hasDifficulty: true,
    accentColor: '#E11D48',
    rules: [
      'Rubis doit relier le bord Haut au bord Bas ; Saphir doit relier le bord Gauche au bord Droit.',
      'Posez à tour de rôle un jeton sur n’importe quel hexagone libre.',
      'Le premier joueur à former une chaîne continue entre ses deux bords l’emporte.'
    ],
    controlsHint: 'Touchez un hexagone libre pour poser votre pion'
  },
  {
    id: 'poker',
    title: 'Poker Hold’em',
    subtitle: 'Duel Texas Hold’em sur tapis vert : mises, relances, bluff et abattage final.',
    category: 'cartes-des',
    categoryLabel: 'Cartes & Dés',
    playersLabel: 'IA · En ligne',
    durationLabel: '6 min',
    modes: ['ai', 'online'],
    maxOnlinePlayers: 2,
    hasDifficulty: true,
    accentColor: '#10B981',
    rules: [
      'Combinez vos 2 cartes privées avec les 5 cartes communes pour former la meilleure main de 5 cartes.',
      'Parole, Suivre, Relancer +40 ou Tapis sur 4 tours d’enchères (Preflop à River).',
      'Le joueur avec le plus gros tapis après 8 mains (ou qui met l’autre à sec) gagne.'
    ],
    controlsHint: 'Boutons Se coucher / Suivre / Relancer / Tapis'
  },
  {
    id: 'hearts',
    title: 'Dame de Pique',
    subtitle: 'Jeu de plis à 4 joueurs : esquivez les Cœurs et surtout la redoutable Dame de Pique.',
    category: 'cartes-des',
    categoryLabel: 'Cartes & Dés',
    playersLabel: 'Bots · En ligne (4J)',
    durationLabel: '7 min',
    modes: ['ai', 'online'],
    maxOnlinePlayers: 4,
    hasDifficulty: true,
    accentColor: '#EC4899',
    rules: [
      'Le 2 de Trèfle entame le premier pli ; vous devez toujours fournir la couleur demandée si possible.',
      'Chaque Cœur ramassé vaut +1 point, et la Dame de Pique vaut +13 points !',
      'Dès qu’un joueur atteint 50 points, celui qui a le plus petit score gagne.'
    ],
    controlsHint: 'Touchez une carte surlignée dans votre main pour la jouer'
  },
  {
    id: 'bluff',
    title: 'Menteur (Bluff)',
    subtitle: 'Posez vos cartes face cachée, bluffez sur leur valeur et criez Menteur au bon moment !',
    category: 'cartes-des',
    categoryLabel: 'Cartes & Dés',
    playersLabel: 'Bots · En ligne (4J)',
    durationLabel: '4 min',
    modes: ['ai', 'online'],
    maxOnlinePlayers: 4,
    hasDifficulty: true,
    accentColor: '#F43F5E',
    rules: [
      'Sélectionnez 1 à 3 cartes et annoncez le rang imposé (ou choisissez le rang pour ouvrir le pli).',
      'Les autres joueurs peuvent soit surenchérir sur ce rang, soit crier « Menteur ! ».',
      'Si le joueur accusé a menti, il ramasse toute la pile centrale ; sinon c’est l’accusateur qui ramasse.'
    ],
    controlsHint: 'Sélectionnez 1 à 3 cartes puis Posez ou criez Menteur !'
  },
  {
    id: 'petitbac',
    title: 'Petit Bac Express',
    subtitle: '3 manches chrono de 45s pour trouver Prénom, Pays, Animal, Fruit et Métier en français.',
    category: 'puzzles',
    categoryLabel: 'Puzzles',
    playersLabel: 'Solo · IA · En ligne',
    durationLabel: '3 min',
    modes: ['ai', 'solo', 'online'],
    maxOnlinePlayers: 2,
    hasDifficulty: true,
    accentColor: '#F59E0B',
    rules: [
      'Une lettre est tirée au sort pour chaque manche de 45 secondes.',
      'Remplissez les 5 catégories avec des mots commençant par cette lettre.',
      'Mot unique face à l’adversaire = +15 pts, mot différent = +10 pts, mot identique = +5 pts.'
    ],
    controlsHint: 'Saisir les mots au clavier puis Valider ma manche'
  },
  {
    id: 'quiz',
    title: 'Quiz Chrono',
    subtitle: '10 questions de culture générale en rafale avec bonus vitesse et duels en direct.',
    category: 'puzzles',
    categoryLabel: 'Puzzles',
    playersLabel: 'Solo · IA · En ligne',
    durationLabel: '3 min',
    modes: ['ai', 'solo', 'online'],
    maxOnlinePlayers: 2,
    hasDifficulty: true,
    accentColor: '#6366F1',
    rules: [
      'Répondez à 10 questions variées (Histoire, Sciences, Géo, Cinéma, Sport) en 15s max chacune.',
      'Plus vous répondez vite avec justesse, plus votre bonus de vitesse grimpe.',
      'Obtenez le score total le plus élevé face à l’IA ou à votre ami en ligne.'
    ],
    controlsHint: 'Touchez l’une des 4 propositions avant la fin du chrono'
  },
  {
    id: 'billiards',
    title: 'Billard 8-Ball',
    subtitle: 'Table de billard en acajou & feutre vert avec physique réaliste et visée tactile.',
    category: 'arcade',
    categoryLabel: 'Arcade',
    playersLabel: 'IA · 2J · En ligne',
    durationLabel: '5 min',
    modes: ['ai', 'local', 'online'],
    maxOnlinePlayers: 2,
    hasDifficulty: true,
    accentColor: '#10B981',
    rules: [
      'Glissez sur le tapis pour orienter votre queue de billard et doser la puissance de frappe.',
      'Empochez toutes les billes de votre groupe (Pleines Or ou Rayées Rubis) avant de viser la 8 noire.',
      'Empocher la bille 8 trop tôt ou commettre une faute sur celle-ci fait perdre la partie.'
    ],
    controlsHint: 'Glisser sur la table pour viser et relâcher pour tirer'
  },
  {
    id: 'airhockey',
    title: 'Air Hockey',
    subtitle: 'Duels électriques sur patinoire lumineuse : réflexes purs en solo ou à 2 sur un écran !',
    category: 'arcade',
    categoryLabel: 'Arcade',
    playersLabel: 'IA · 2J Local',
    durationLabel: '2 min',
    modes: ['ai', 'local'],
    hasDifficulty: true,
    accentColor: '#38BDF8',
    rules: [
      'Déplacez votre maillet dans votre moitié de patinoire pour frapper le palet doré.',
      'En mode 2J Local, deux joueurs peuvent jouer face à face simultanément sur le même écran tactile.',
      'Le premier joueur à inscrire 7 buts remporte la rencontre.'
    ],
    controlsHint: 'Glisser votre maillet au doigt ou à la souris dans votre camp'
  },
  {
    id: 'coupletruth',
    title: 'Action ou Vérité Duo',
    subtitle: 'Cartes romantiques à 3 intensités (Doux, Complices, Audacieux) sur place ou en direct.',
    category: 'couples',
    categoryLabel: 'Couples',
    playersLabel: '2J · En ligne',
    durationLabel: '6 min',
    modes: ['local', 'online'],
    maxOnlinePlayers: 2,
    accentColor: '#F43F5E',
    rules: [
      'Choisissez votre niveau d’ambiance : Doux, Complices ou Audacieux.',
      'À tour de rôle, tirez une carte Vérité ou Action et relevez le moment tendre ensemble.',
      'Compatible en face à face ou à distance avec le chat vocal en direct.'
    ],
    controlsHint: 'Choisir Vérité ou Action puis Accompli'
  },
  {
    id: 'couplesync',
    title: 'Télépathie Amoureuse',
    subtitle: 'Testez votre osmose : répondez en secret sur vos goûts et voyez si vous êtes alignés.',
    category: 'couples',
    categoryLabel: 'Couples',
    playersLabel: '2J · En ligne',
    durationLabel: '4 min',
    modes: ['local', 'online'],
    maxOnlinePlayers: 2,
    accentColor: '#EC4899',
    rules: [
      '8 questions romantiques et du quotidien pour mesurer votre complicité.',
      'En 2J Local, répondez secrètement l’un après l’autre grâce à l’écran de confidentialité.',
      'En direct, vos réponses sont révélées simultanément dès que vous avez tous deux validé.'
    ],
    controlsHint: 'Touchez secrètement votre réponse préférée'
  },
  {
    id: 'couplewho',
    title: 'Qui de nous deux ?',
    subtitle: '10 dilemmes tendres et drôles pour voir si vous êtes d’accord sur vos petites habitudes.',
    category: 'couples',
    categoryLabel: 'Couples',
    playersLabel: '2J · En ligne',
    durationLabel: '4 min',
    modes: ['local', 'online'],
    maxOnlinePlayers: 2,
    accentColor: '#FB7185',
    rules: [
      'Une affirmation amusante ou romantique apparaît à l’écran.',
      'Désignez secrètement qui des deux correspond le mieux au portrait.',
      'Chaque vote unanime augmente votre score d’accord du couple.'
    ],
    controlsHint: 'Sélectionnez Partenaire 1 ou Partenaire 2 en secret'
  },
  {
    id: 'lovetrail',
    title: 'Parcours des Cœurs',
    subtitle: 'Jeu de l’oie amoureux en 16 cases remplies de câlins, compliments et surprises.',
    category: 'couples',
    categoryLabel: 'Couples',
    playersLabel: '2J · En ligne',
    durationLabel: '5 min',
    modes: ['local', 'online'],
    maxOnlinePlayers: 2,
    accentColor: '#E11D48',
    rules: [
      'Lancez le dé à tour de rôle pour progresser sur les 16 cases du parcours.',
      'Chaque case déclenche une petite attention : compliment, sourire, câlin ou raccourci.',
      'Le premier à atteindre le Cœur Final remporte le Dîner aux chandelles.'
    ],
    controlsHint: 'Touchez Lancer le dé à chaque tour'
  }
];
