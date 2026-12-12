-- Novum 1.2.1: fünf weitere KI-Unternehmen (Freigabe durch den Nutzer am 12.12.2026)
--
-- Alle Quellen sind offiziell und wurden vorab mit dem Scanner-Code getestet:
--   Mistral AI   – RSS-Feed der News-Seite
--   xAI          – heißt inzwischen „SpaceX Super Intelligence“ (x.ai leitet auf spacexsi.com um)
--   DeepSeek     – News-Bereich der offiziellen API-Doku (die Seitenleiste listet alle Meldungen)
--   Qwen         – Research-Feed von qwen.ai (der alte Blog auf github.io wird nicht mehr gepflegt)
--   ElevenLabs   – Blog-Feed mit vielen Kundengeschichten, daher mit Stichwortfilter vor der KI

insert into public.companies (id, name, website) values
  ('mistral',    'Mistral AI',     'https://mistral.ai'),
  ('xai',        'SpaceXSI (xAI)', 'https://spacexsi.com'),
  ('deepseek',   'DeepSeek',       'https://www.deepseek.com'),
  ('qwen',       'Qwen (Alibaba)', 'https://qwen.ai'),
  ('elevenlabs', 'ElevenLabs',     'https://elevenlabs.io')
on conflict (id) do nothing;

insert into public.sources (company_id, name, url, kind, fast_check, prefilter, link_pattern) values
  ('mistral',    'Mistral News',       'https://mistral.ai/news/rss',                  'rss',  true,  false, null),
  ('xai',        'SpaceXSI News',      'https://spacexsi.com/news',                    'html', true,  false,
     '^https://spacexsi\.com/news/[a-z0-9]+([.-][a-z0-9]+)*$'),
  ('deepseek',   'DeepSeek API News',  'https://api-docs.deepseek.com/news/news1226',  'html', true,  false,
     '^https://api-docs\.deepseek\.com/news/news\d+$'),
  ('qwen',       'Qwen Research',      'https://qwen.ai/research/rss',                 'rss',  true,  false, null),
  ('elevenlabs', 'ElevenLabs Blog',    'https://elevenlabs.io/blog/rss.xml',           'rss',  false, true,  null)
on conflict (url) do nothing;
