-- Seed des joueurs réels issus du formulaire d'inscription (tous initialisés à 5.0M)
-- Poste provisoire : 1er joueur de chaque équipe en GK (1 parmi 6), les autres en MID
-- en attendant la liste définitive des gardiens.

with raw(team_short, name, position, price) as (
  values
    -- FC Oxford (OXF)
    ('OXF', 'Rouijel Mohamed', 'GK', 5.0),
    ('OXF', 'Hamza El Faghloumi', 'PLAYER', 5.0),
    ('OXF', 'Achraf Lemrani', 'PLAYER', 5.0),
    ('OXF', 'Yahia Civil', 'PLAYER', 5.0),
    ('OXF', 'Ilyas Bensaid', 'PLAYER', 5.0),
    ('OXF', '5o Achraf', 'PLAYER', 5.0),

    -- Mogador 212 (MOG)
    ('MOG', 'Faris Achaari', 'GK', 5.0),
    ('MOG', 'Zakaria Chegdani', 'PLAYER', 5.0),
    ('MOG', 'Haytham Jijane', 'PLAYER', 5.0),
    ('MOG', 'Rayane Hamdi', 'PLAYER', 5.0),
    ('MOG', 'Ahmed El Ouaourti', 'PLAYER', 5.0),
    ('MOG', 'Anass Rassine', 'PLAYER', 5.0),

    -- Anassi FC (ANA)
    ('ANA', 'Alaeddine Abba', 'GK', 5.0),
    ('ANA', 'Taha Bahsine', 'PLAYER', 5.0),
    ('ANA', 'Ilyas Messouli', 'PLAYER', 5.0),
    ('ANA', 'Haytham Laarabi', 'PLAYER', 5.0),
    ('ANA', 'Rachid Naciri', 'PLAYER', 5.0),
    ('ANA', 'Mouad Jounane', 'PLAYER', 5.0),

    -- Bajjo FC (BAJ)
    ('BAJ', 'Saad Eshimi', 'GK', 5.0),
    ('BAJ', 'Yousfi Fahd', 'PLAYER', 5.0),
    ('BAJ', 'El Youssoufi Nizar', 'PLAYER', 5.0),
    ('BAJ', 'Abderrahman Chbabi', 'PLAYER', 5.0),
    ('BAJ', 'Adama Fall', 'PLAYER', 5.0),
    ('BAJ', 'Soufiane Ait Rahou', 'PLAYER', 5.0),

    -- Eagles (EGL)
    ('EGL', 'Reda Oukhali', 'GK', 5.0),
    ('EGL', 'Mohammed Amine Kacha', 'PLAYER', 5.0),
    ('EGL', 'Houssam Anas', 'PLAYER', 5.0),
    ('EGL', 'Mohammed Amine Achahbar', 'PLAYER', 5.0),
    ('EGL', 'Amine Rais', 'PLAYER', 5.0),
    ('EGL', 'Hamza Amzil', 'PLAYER', 5.0),

    -- 3na Wdir Dhna (3WD)
    ('3WD', 'Adam Benazza', 'GK', 5.0),
    ('3WD', 'Akram El Mellouki', 'PLAYER', 5.0),
    ('3WD', 'Ilyass Berrouki', 'PLAYER', 5.0),
    ('3WD', 'Amine Azzabi', 'PLAYER', 5.0),
    ('3WD', 'Ilyas', 'PLAYER', 5.0),
    ('3WD', 'Salah', 'PLAYER', 5.0),

    -- Celtic (CEL)
    ('CEL', 'Es-Sarrar Salah', 'GK', 5.0),
    ('CEL', 'Talal Errafdi', 'PLAYER', 5.0),
    ('CEL', 'Ilyas Talbi', 'PLAYER', 5.0),
    ('CEL', 'Wadie El Ghazi', 'PLAYER', 5.0),
    ('CEL', 'Ayman Zeraf', 'PLAYER', 5.0),
    ('CEL', 'Aymane Salihi', 'PLAYER', 5.0),

    -- FC Proctor (PRO)
    ('PRO', 'Khiat Ayoub', 'GK', 5.0),
    ('PRO', 'Ziyad Sakhra', 'PLAYER', 5.0),
    ('PRO', 'Amine Rais', 'PLAYER', 5.0),
    ('PRO', 'Ghassane Errerhaoui', 'PLAYER', 5.0),
    ('PRO', 'Bilal Morchad', 'PLAYER', 5.0),
    ('PRO', 'Anas Bakkali', 'PLAYER', 5.0),

    -- Elite XI (ELI)
    ('ELI', 'Ilyass Barouki', 'GK', 5.0),
    ('ELI', 'Souhail Salmi', 'PLAYER', 5.0),
    ('ELI', 'Ismail Sallaou', 'PLAYER', 5.0),
    ('ELI', 'Zakaria', 'PLAYER', 5.0),
    ('ELI', 'Adam', 'PLAYER', 5.0),

    -- Loci Causa (LOC)
    ('LOC', 'Atifi Amine', 'GK', 5.0),
    ('LOC', 'Abdelhakim Oumast', 'PLAYER', 5.0),
    ('LOC', 'Lahcen Ousalem', 'PLAYER', 5.0),
    ('LOC', 'Saad Ait Talab', 'PLAYER', 5.0),
    ('LOC', 'Abdessamad Ighiour', 'PLAYER', 5.0),
    ('LOC', 'Zakaryae Louarti', 'PLAYER', 5.0),

    -- Ittihad Chlou7 (ITC)
    ('ITC', 'Zarouali Mohamed', 'GK', 5.0),
    ('ITC', 'Ilyas Messouli', 'PLAYER', 5.0),
    ('ITC', 'Benaicha Ouassim', 'PLAYER', 5.0),
    ('ITC', 'Adam Chahb', 'PLAYER', 5.0),
    ('ITC', 'Chouaib Abid', 'PLAYER', 5.0),
    ('ITC', 'Ouraho Zakaria', 'PLAYER', 5.0),

    -- Athletico 5 (ATH)
    ('ATH', 'El Bouhlali Soulaimane', 'GK', 5.0),
    ('ATH', 'Jabbouri Yahya', 'PLAYER', 5.0),
    ('ATH', 'Ayman Fakih', 'PLAYER', 5.0),
    ('ATH', 'Chekroun Ilias', 'PLAYER', 5.0),
    ('ATH', 'Soufiane Saber-Lih-Allah', 'PLAYER', 5.0),
    ('ATH', 'Khondowe Bornface', 'PLAYER', 5.0),

    -- FC Wagande (WAG)
    ('WAG', 'Walid Rahmouni', 'GK', 5.0),
    ('WAG', 'Yassin Dkhissi', 'PLAYER', 5.0),
    ('WAG', 'Adam Mansouri', 'PLAYER', 5.0),
    ('WAG', 'Yassine Abouricha', 'PLAYER', 5.0),
    ('WAG', 'Oussama Dahbi', 'PLAYER', 5.0),
    ('WAG', 'Youness El Hanaoui', 'PLAYER', 5.0),

    -- Azzuri (AZZ)
    ('AZZ', 'Ismail Baziou', 'GK', 5.0),
    ('AZZ', 'Aymane Mahfoud', 'PLAYER', 5.0),
    ('AZZ', 'Mehdi El Amrich', 'PLAYER', 5.0),
    ('AZZ', 'Adam Rjeb', 'PLAYER', 5.0),
    ('AZZ', 'Ali Azizi', 'PLAYER', 5.0),
    ('AZZ', 'Cire Elimane Sall', 'PLAYER', 5.0),

    -- Ytoub (YTB)
    ('YTB', 'Mohammed Yassine Sabrane', 'GK', 5.0),
    ('YTB', 'Taha Benhamadi', 'PLAYER', 5.0),
    ('YTB', 'Badr Laklach', 'PLAYER', 5.0),
    ('YTB', 'Omar Bouhlal', 'PLAYER', 5.0),
    ('YTB', 'Ismail Allouch', 'PLAYER', 5.0),
    ('YTB', 'Adam Benaaza', 'PLAYER', 5.0),

    -- 666 (666)
    ('666', 'Ech-Charyfy Simo', 'GK', 5.0),
    ('666', 'Mahmoud Ezzouhry', 'PLAYER', 5.0),
    ('666', 'Bilal Naji', 'PLAYER', 5.0),
    ('666', 'Mohammed Madroumi', 'PLAYER', 5.0),
    ('666', 'Mohammed Gorfti', 'PLAYER', 5.0),
    ('666', 'Reda Bentahila', 'PLAYER', 5.0),

    -- Blues FC (BLU)
    ('BLU', 'Marwane Bouihi', 'GK', 5.0),
    ('BLU', 'Aymane Laoulidi', 'PLAYER', 5.0),
    ('BLU', 'Fahd El Fraygui', 'PLAYER', 5.0),
    ('BLU', 'Madany Sy', 'PLAYER', 5.0),
    ('BLU', 'Rayane Aaba', 'PLAYER', 5.0),
    ('BLU', 'Salah Eddine Elrhaffouli', 'PLAYER', 5.0),

    -- 7M7 (7M7)
    ('7M7', 'Mohammed Aitelhaj', 'GK', 5.0),
    ('7M7', 'Hicham Qasid', 'PLAYER', 5.0),
    ('7M7', 'Rayan Essadki', 'PLAYER', 5.0),
    ('7M7', 'Mouad', 'PLAYER', 5.0),
    ('7M7', 'Otham Lchguer', 'PLAYER', 5.0),
    ('7M7', 'Talbi', 'PLAYER', 5.0),

    -- FC Nexus (NEX)
    ('NEX', 'Mohamed El Barae Sbaibi', 'GK', 5.0),
    ('NEX', 'Ahmed Oubenaali', 'PLAYER', 5.0),
    ('NEX', 'Outhman Es Safryouy', 'PLAYER', 5.0),
    ('NEX', 'Hamza Ait El Haj', 'PLAYER', 5.0),
    ('NEX', 'Bilal Oihyaoui', 'PLAYER', 5.0),
    ('NEX', 'Abdelouadoud Aboulaich', 'PLAYER', 5.0),

    -- FC Zwafria (ZWA)
    ('ZWA', 'Rida Benhammi', 'GK', 5.0),
    ('ZWA', 'Yassir Bahami', 'PLAYER', 5.0),
    ('ZWA', 'Haitame Jaouragh', 'PLAYER', 5.0),
    ('ZWA', 'Mohamed Aayouy', 'PLAYER', 5.0),
    ('ZWA', 'Saad Outaleb', 'PLAYER', 5.0),

    -- Cazadores (CAZ)
    ('CAZ', 'Aymen Jakani', 'GK', 5.0),
    ('CAZ', 'Marouane Kasimi', 'PLAYER', 5.0),
    ('CAZ', 'Alae Raji', 'PLAYER', 5.0),
    ('CAZ', 'Sohaib Sougrati', 'PLAYER', 5.0),
    ('CAZ', 'Mehdi Saine', 'PLAYER', 5.0),
    ('CAZ', 'Yahya Sarsour', 'PLAYER', 5.0),

    -- Slak FC (SLK)
    ('SLK', 'Houcine Lasri', 'GK', 5.0),
    ('SLK', 'Hmadate Aymane', 'PLAYER', 5.0),
    ('SLK', 'Ouazzani Idriss', 'PLAYER', 5.0),
    ('SLK', 'Anas Benyachou', 'PLAYER', 5.0),
    ('SLK', 'Le Mouadden Yassi', 'PLAYER', 5.0),
    ('SLK', 'El Loubab Abdelhamid', 'PLAYER', 5.0),

    -- Lazarus (LAZ)
    ('LAZ', 'Souhail Salhi', 'GK', 5.0),
    ('LAZ', 'Aymane Bouazza', 'PLAYER', 5.0),
    ('LAZ', 'Adam Zegwagh', 'PLAYER', 5.0),
    ('LAZ', 'Youssef Bahmane', 'PLAYER', 5.0),
    ('LAZ', 'Ayoub Andam', 'PLAYER', 5.0),
    ('LAZ', 'Mouad Mansoury', 'PLAYER', 5.0),

    -- FC Halazon (HAL)
    ('HAL', 'Barir Ali', 'GK', 5.0),
    ('HAL', 'Ouays Daoud', 'PLAYER', 5.0),
    ('HAL', 'Diae Eddine Houari', 'PLAYER', 5.0),
    ('HAL', 'Nassim Daggou', 'PLAYER', 5.0),
    ('HAL', 'Roméo Somda', 'PLAYER', 5.0),
    ('HAL', 'Ahmed Hmidani', 'PLAYER', 5.0),

    -- FC Bananito (BAN)
    ('BAN', 'Alaoui Belrhiti Younes', 'GK', 5.0),
    ('BAN', 'Alaoui Belrhiti Othman', 'PLAYER', 5.0),
    ('BAN', 'Saad Mnina', 'PLAYER', 5.0),
    ('BAN', 'Mehdi El Amrich', 'PLAYER', 5.0),
    ('BAN', 'Ziad', 'PLAYER', 5.0),
    ('BAN', 'Mohamed', 'PLAYER', 5.0),

    -- Khfaf Draf (KHD)
    ('KHD', 'Adam Boulmane', 'GK', 5.0),
    ('KHD', 'Marouane Assouab', 'PLAYER', 5.0),
    ('KHD', 'Omar Skhairi', 'PLAYER', 5.0),
    ('KHD', 'Yahya Mahdar', 'PLAYER', 5.0),
    ('KHD', 'Mohamed Yasser Dib', 'PLAYER', 5.0),
    ('KHD', 'Walid El Khaldi', 'PLAYER', 5.0),

    -- FCB (FCB)
    ('FCB', 'Chafai Hamza', 'GK', 5.0),
    ('FCB', 'Mohamed Amine Belasri', 'PLAYER', 5.0),
    ('FCB', 'Youssef Laaroussi', 'PLAYER', 5.0),
    ('FCB', 'Mohamed Madroumi', 'PLAYER', 5.0),
    ('FCB', 'Mohamed Benazza', 'PLAYER', 5.0),

    -- Fer9a Casawya (FRC)
    ('FRC', 'Zarouali Mohamed', 'GK', 5.0),
    ('FRC', 'Abid Chouaib', 'PLAYER', 5.0),
    ('FRC', 'Nacer El Hachimi', 'PLAYER', 5.0),
    ('FRC', 'Taoufiq Bouaalam', 'PLAYER', 5.0),
    ('FRC', 'Farid Monstassir', 'PLAYER', 5.0),
    ('FRC', 'Ramidi Khalid', 'PLAYER', 5.0),

    -- Tazz FC (TAZ)
    ('TAZ', 'El Kharchi Sohayb', 'GK', 5.0),
    ('TAZ', 'Ali Hanchaoui', 'PLAYER', 5.0),
    ('TAZ', 'Yahya Mrigua', 'PLAYER', 5.0),
    ('TAZ', 'Souhail Ismaili', 'PLAYER', 5.0),
    ('TAZ', 'Ayman Rhayete', 'PLAYER', 5.0),
    ('TAZ', 'Marwane Kabiri', 'PLAYER', 5.0)
)
insert into public.players (team_id, name, position, price)
select t.id, r.name, r.position, r.price
from raw r
join public.teams t on upper(t.short_name) = r.team_short
where not exists (
  select 1 from public.players p
  where p.team_id = t.id and lower(p.name) = lower(r.name)
);
