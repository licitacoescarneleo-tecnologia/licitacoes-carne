#!/usr/bin/env python3
"""Junta os 4 JSON do painel (licitacoes, itens, movimentacoes, cobertura) e grava data.json criptografado com a senha.

Uso: SENHA_PAINEL='...' python3 tools/publicar.py <pasta-com-os-4-json> <saida/data.json>

Formato: JSON compactado com gzip e criptografado com AES-256-GCM, chave PBKDF2-SHA256 (200.000 iterações) a partir da senha. A página (index.html) faz o caminho inverso
no navegador. Sem a senha, data.json é ilegível.
"""
import base64, gzip, json, os, sys
from datetime import datetime, timezone, timedelta

from cryptography.hazmat.primitives import hashes
from cryptography.hazmat.primitives.ciphers.aead import AESGCM
from cryptography.hazmat.primitives.kdf.pbkdf2 import PBKDF2HMAC

ITER = 200_000
NOMES = ['licitacoes', 'itens', 'movimentacoes', 'cobertura']


def main():
    if len(sys.argv) != 3:
        sys.exit(__doc__)
    pasta, saida = sys.argv[1], sys.argv[2]
    senha = os.environ.get('SENHA_PAINEL')
    if not senha:
        sys.exit('Defina a variável SENHA_PAINEL.')
    pacote = {}
    for n in NOMES:
        with open(os.path.join(pasta, n + '.json'), encoding='utf-8') as f:
            d = json.load(f)
        if not isinstance(d, dict) or not isinstance(d.get('rows'), list):
            sys.exit(f'{n}.json precisa ter o formato {{"rows": [...], "meta": [...]}}')
        pacote[n] = {'rows': d['rows'], 'meta': d.get('meta', [])}
    pacote['gerado_em'] = datetime.now(timezone(timedelta(hours=-3))).isoformat(timespec='seconds')
    claro = json.dumps(pacote, ensure_ascii=False, separators=(',', ':')).encode('utf-8')
    compacto = gzip.compress(claro, compresslevel=9, mtime=0)

    salt, iv = os.urandom(16), os.urandom(12)
    chave = PBKDF2HMAC(algorithm=hashes.SHA256(), length=32, salt=salt, iterations=ITER).derive(senha.encode('utf-8'))
    ct = AESGCM(chave).encrypt(iv, compacto, None)
    b = lambda x: base64.b64encode(x).decode('ascii')
    os.makedirs(os.path.dirname(os.path.abspath(saida)), exist_ok=True)
    with open(saida, 'w', encoding='utf-8') as f:
        json.dump({'v': 1, 'gz': 1, 'kdf': 'PBKDF2-SHA256', 'iter': ITER, 'salt': b(salt), 'iv': b(iv), 'ct': b(ct)}, f)
    print(f'{saida}: {sum(len(pacote[n]["rows"]) for n in NOMES)} linhas, {len(claro)} bytes antes de criptografar')


if __name__ == '__main__':
    main()
