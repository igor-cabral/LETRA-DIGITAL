-- Exemplo: avisos do arquivo "Aviso Missa 2026.12.13" (texto copiado como está).
INSERT OR REPLACE INTO notices(id,title,subtitle,body,color,icon,position) VALUES('exemplo-1','DIA 14 · SEGUNDA','Novena de Natal','Sexta novena – 14/12 (segunda)
Sétima novena – 17/12 (quinta)
Oitava novena – 18/12 (sexta)

Sempre às 19h30m aqui na Igreja','#60CAF3','presepio',1);
INSERT OR REPLACE INTO notices(id,title,subtitle,body,color,icon,position) VALUES('exemplo-2','DIA 15 · TERÇA','Cerimônia de Formatura','Missa de formatura do 9º ano da escola Hans Muller, às 19h.','#F2AA84','formatura',2);
INSERT OR REPLACE INTO notices(id,title,subtitle,body,color,icon,position) VALUES('exemplo-3','Dia 16 · QUARTA','Celebração Penitencial','Em preparação para o Natal.
Aqui na Igreja às 19h30m.','#E59EDD','confissao',3);
INSERT OR REPLACE INTO notices(id,title,subtitle,body,color,icon,position) VALUES('exemplo-4','Dia 20 · DOMINGO','Menino Jesus','Benção da imagem do menino Jesus que será colocada no presépio.
Na missas das 9h, será a última novena.','#A6CAEC','menino',4);
INSERT OR REPLACE INTO notices(id,title,subtitle,body,color,icon,position) VALUES('exemplo-5','13 E 20 DE DEZEMBRO','Carnê da Construção','Dia 13 nas missas das 9h e 19h e no próximo domingo (20) às 19h faremos a entrega da lembranças.','#E0B34A','casa',5);
INSERT OR REPLACE INTO notices(id,title,subtitle,body,color,icon,position) VALUES('exemplo-6','Dia 24 · QUINTA','Vigília de Natal','Missa celebrada às 19h.
No dia 25, missa somente às 19h.','#B4E5A2','vigilia',6);
INSERT OR REPLACE INTO notices(id,title,subtitle,body,color,icon,position) VALUES('exemplo-7','PERÍODO DE FÉRIAS','Horário das Missas','Após Natal até final de Janeiro.
Missa aos sábados às 19h e aos domingos às 9h e 19h.','#D86DCB','alerta',7);
INSERT OR REPLACE INTO notices(id,title,subtitle,body,color,icon,position) VALUES('exemplo-8','RECESSO SECRETARIA','Horário das Missas','A secretaria estará em recess entre os dias 22/12 a 06/01.
Em Janeiro não haverá expediente aos sábados.','#FFFF00','alerta',8);
INSERT OR REPLACE INTO notices(id,title,subtitle,body,color,icon,position) VALUES('exemplo-9','CALENDARIO 2027','Dizimistas','Lembramo-os para retirarem o calendário 2027 de nossa comunidade paroquial.','#E0B34A','calendario',9);
INSERT OR REPLACE INTO notices(id,title,subtitle,body,color,icon,position) VALUES('exemplo-10','Ação Social','Cookie Solidário','Na sua saída, adquira os cookies da Pastoral Social. A renda será revertida para ajudarmos uma família carente.','#4E95D9','cookie',10);
INSERT INTO meta(key,value) VALUES('rev',1) ON CONFLICT(key) DO UPDATE SET value=value+1;
