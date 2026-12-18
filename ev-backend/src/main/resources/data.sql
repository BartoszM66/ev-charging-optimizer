INSERT INTO chargers (name, location, max_power_kw) VALUES
                                                        ('Charger A1 - Krakow Centrum', 'ul. Zablocie 43a, Krakow', 22),
                                                        ('Charger B2 - Galeria Kazimierz', 'ul. Podgorska 34, Krakow', 50),
                                                        ('Charger C3 - Tauron Arena', 'ul. Stanislawa Lema 7, Krakow', 11),
                                                        ('Charger D4 - Lotnisko Balice', 'ul. Kapitana Mieczyslawa Medweckiego 1, Balice', 150)
ON CONFLICT (name) DO NOTHING;
