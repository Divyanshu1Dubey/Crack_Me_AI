"""Adapters that read the library's sources (official APIs, OAI-PMH, bulk catalogues, curated lists) and yield
normalised records (library.records). Each adapter module has fetch(**params) and normalize(raw, **params).

Rules for every adapter (docs/strategy/library/open_sources_verified.md):
- official APIs and harvesting endpoints only, within their rate limits, with an honest user agent and no personal
  data; never past a paywall, login or a "not allowed" answer;
- the licence comes from the source record; nothing is invented;
- full text and files stay at the source unless the licence allows redistribution.
"""
ADAPTERS = ('europepmc', 'doab_oai', 'seed')


def adapter(name: str):
    if name == 'europepmc':
        from . import europepmc
        return europepmc
    if name == 'doab_oai':
        from . import doab_oai
        return doab_oai
    raise ValueError(f'unknown library adapter {name!r}')
