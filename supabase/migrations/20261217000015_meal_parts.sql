-- A meal made of separate preparations lists its parts (each its own recipe); shopping and prep use the parts.
alter table public.dishes add column if not exists parts text[] not null default '{}';
-- New part recipes (br_kappa, br_bhature, br_makki, l_sarson, br_ragimudde, l_saaru, br_bedmi, l_misal, s_batatavada, l_panchmel,
-- br_baati, ds_churma, br_litti, sd_chokha, l_zunka, br_bhakri, br_vade, l_malvanichk, l_sindhidal, br_pakwan, l_varan) were inserted
-- and written by generate-recipe on 17 Dec; 18 combined meals now point at their parts. Regional breads carry the 'reg' tag.
