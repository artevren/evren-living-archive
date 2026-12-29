-- IMPORTACIÓN OPCIONAL DE LOS SEIS REGISTROS DE NARYU.
-- NO ejecutar automáticamente. Revisar antes: varios títulos y enlaces están pendientes.
-- Quedan como BORRADORES y no se mostrarán al público hasta publicar desde Administrador.
-- Los recuentos originales de 0 palabras de UPDATE y PRENSA se representan como NULL
-- para distinguir 'sin registrar' de 'efectivamente cero palabras'.
insert into public.activities
(collection_slug,title,authors,collaborators,category,activity_date,registration_number,modality,points,word_count,writing_url,shared_status,is_published)
select v.* from (values
('naryu','La ciudad que promete todo','Evren Seonwoo',null,'Inicial','2026-12-03'::date,'#N_00','Individual',300,1220,null,'Pendiente',false),
('naryu','Una ciudad que vuelve a respirar','Evren Seonwoo',null,'Semanal','2026-12-08'::date,'#N_55','Individual',300,2086,null,'Pendiente',false),
('naryu','Sin título','Evren Seonwoo',null,'Extra','2026-12-09'::date,'#N_Extra1','Individual',500,1113,null,'Pendiente',false),
('naryu','Sin título','Evren Seonwoo','Kaira Idun','Extra','2026-12-09'::date,'#N_Extra2','Dúo',600,562,null,'Pendiente',false),
('naryu','Sin título','Evren Seonwoo',null,'Update','2026-12-09'::date,'#UPDATE_13','Individual',150,null,null,'Pendiente',false),
('naryu','The Red Line, 04 de diciembre','Evren Seonwoo',null,'Prensa','2026-12-06'::date,'#F-0412','Individual',100,null,null,'Pendiente',false)
) as v(collection_slug,title,authors,collaborators,category,activity_date,registration_number,modality,points,word_count,writing_url,shared_status,is_published)
where not exists (select 1 from public.activities a where a.registration_number=v.registration_number and a.collection_slug=v.collection_slug);
