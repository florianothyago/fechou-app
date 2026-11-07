#!/usr/bin/env python3
"""Login local para inspeção manual da API; nunca imprime senha ou cookie."""
import argparse
import getpass
import http.cookiejar
import json
import os
from pathlib import Path
import tempfile
import urllib.error
import urllib.parse
import urllib.request


def local_url(value):
    url = urllib.parse.urlsplit(value)
    if url.scheme != 'http' or url.hostname not in {'localhost', '127.0.0.1', '::1'} or url.port not in {3000, 3101} or url.username or url.password or url.path not in {'', '/'} or url.query or url.fragment:
        raise ValueError('Use somente http://localhost:3000 ou o servidor E2E local identificado em 3101.')
    return value.rstrip('/')


def cookie_path(value):
    path = Path(value).expanduser().absolute()
    resolved = path.resolve()
    roots = {Path('/tmp').resolve(), Path(tempfile.gettempdir()).resolve()}
    if not any(root in resolved.parents for root in roots) or not path.parent.is_dir():
        raise ValueError('Guarde o cookie em diretório temporário existente, por exemplo /tmp/fechou-recepcao.cookies.')
    if path.exists() or path.is_symlink():
        raise ValueError('O arquivo já existe; escolha outro nome para preservar a sessão anterior.')
    return path


def normalize_host_cookies(jar, base):
    # Python appends .local to host-only localhost cookies; curl expects localhost.
    host = urllib.parse.urlsplit(base).hostname
    for cookie in jar:
        if not cookie.domain_specified:
            cookie.domain = host


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--base-url', default='http://localhost:3000')
    parser.add_argument('--cookies', required=True, help='Arquivo novo em /tmp para o cookie da sessão')
    args = parser.parse_args()
    try:
        base = local_url(args.base_url)
        path = cookie_path(args.cookies)
    except ValueError as error:
        parser.error(str(error))
    email = input('E-mail da conta local: ').strip()
    password = getpass.getpass('Senha (não aparece na tela): ')
    jar = http.cookiejar.MozillaCookieJar(str(path))
    opener = urllib.request.build_opener(urllib.request.ProxyHandler({}), urllib.request.HTTPCookieProcessor(jar))
    request = urllib.request.Request(base + '/api/auth/login', data=json.dumps({'email': email, 'senha': password}).encode(), headers={'Content-Type': 'application/json'}, method='POST')
    try:
        with opener.open(request, timeout=15) as response:
            if response.status != 200 or not any(cookie.name == 'fechou-session' for cookie in jar):
                raise ValueError('O login não devolveu a sessão esperada.')
        normalize_host_cookies(jar, base)
        fd = os.open(path, os.O_WRONLY | os.O_CREAT | os.O_EXCL, 0o600)
        os.close(fd)
        jar.save(ignore_discard=True, ignore_expires=True)
    except urllib.error.HTTPError as error:
        print(f'Login negado: HTTP {error.code}. Confira a conta, senha e situação do acesso.')
        return 1
    except (urllib.error.URLError, OSError, ValueError) as error:
        print(f'Não foi possível preparar a sessão local: {error}')
        return 1
    print(f'Login HTTP 200. Cookie salvo com permissão privada em {path}.')
    print(f'Próxima consulta: curl -sS -b {path} {base}/api/auth/me | python3 -m json.tool')
    return 0


if __name__ == '__main__':
    raise SystemExit(main())
