#!/usr/bin/env python3
"""Confere os arquivos de dados do site antes de abrir o pull request.

Uso: python3 scripts/validar.py   (rodar na raiz do repositório)
Sai com código 1 e lista os problemas se algo estiver fora do formato.
"""
import json, re, sys, pathlib

RAIZ = pathlib.Path(__file__).resolve().parent.parent
DATA = RAIZ / "data"
erros = []

def carregar(p):
    try:
        return json.loads(p.read_text(encoding="utf-8"))
    except Exception as e:
        erros.append(f"{p.relative_to(RAIZ)}: JSON inválido ({e})")
        return None

def num_ou_nulo(v):
    return v is None or isinstance(v, (int, float))

def checar_item(ctx, it, precisa_valor=False):
    if not isinstance(it.get("nome"), str) or not it["nome"]:
        erros.append(f"{ctx}: falta 'nome'")
    if not num_ou_nulo(it.get("valor")) or (precisa_valor and it.get("valor") is None):
        erros.append(f"{ctx} ({it.get('nome')}): 'valor' deve ser número")
    if not num_ou_nulo(it.get("var")):
        erros.append(f"{ctx} ({it.get('nome')}): 'var' deve ser número em % ou null")
    if "casas" in it and not isinstance(it["casas"], int):
        erros.append(f"{ctx} ({it.get('nome')}): 'casas' deve ser inteiro")

def checar_dia(p):
    d = carregar(p)
    if d is None:
        return None
    ctx = str(p.relative_to(RAIZ))
    if d.get("data") != p.stem:
        erros.append(f"{ctx}: 'data' deve ser igual ao nome do arquivo ({p.stem})")
    for k in ["rotulo", "atualizado", "manchete"]:
        if not isinstance(d.get(k), str) or not d[k].strip():
            erros.append(f"{ctx}: falta '{k}'")
    for k in ["destaques", "precos", "atualizacoes", "noticias", "motores", "tendencias", "agenda", "fontes"]:
        if not isinstance(d.get(k), list):
            erros.append(f"{ctx}: '{k}' deve ser uma lista (pode ser vazia)")
    for it in d.get("destaques", []):
        checar_item(ctx + " destaques", it)
    if len(d.get("destaques", [])) > 6:
        erros.append(f"{ctx}: no máximo 6 destaques")
    mv = d.get("movimentos")
    if not isinstance(mv, dict) or not isinstance(mv.get("itens"), list):
        erros.append(f"{ctx}: 'movimentos' deve ter 'itens' (lista)")
    else:
        for it in mv["itens"]:
            if not isinstance(it.get("var"), (int, float)):
                erros.append(f"{ctx} movimentos ({it.get('nome')}): 'var' deve ser número")
    for g in d.get("precos", []):
        if not g.get("grupo") or not isinstance(g.get("itens"), list):
            erros.append(f"{ctx}: cada grupo de 'precos' precisa de 'grupo' e 'itens'")
            continue
        for it in g["itens"]:
            checar_item(f"{ctx} precos/{g['grupo']}", it)
    for u in d.get("atualizacoes", []):
        if u.get("hora") not in ("8h", "12h", "15h", "18h"):
            erros.append(f"{ctx}: hora de atualização inválida ({u.get('hora')})")
    for t in d.get("tendencias", []):
        if t.get("status") not in ("confirmado", "especulação", "não confirmado"):
            erros.append(f"{ctx}: status de tendência inválido ({t.get('status')})")
    for u in d.get("fontes", []):
        if not isinstance(u, str) or not u.startswith("https://"):
            erros.append(f"{ctx}: fonte deve começar com https:// ({u})")
    return d

dias = {}
for p in sorted((DATA / "dias").glob("*.json")):
    if not re.fullmatch(r"\d{4}-\d{2}-\d{2}", p.stem):
        erros.append(f"{p.name}: nome deve ser AAAA-MM-DD.json")
    d = checar_dia(p)
    if d:
        dias[p.stem] = d

idx = carregar(DATA / "index.json")
if idx:
    lista = [x.get("data") for x in idx.get("dias", [])]
    if lista != sorted(lista, reverse=True):
        erros.append("index.json: 'dias' deve estar do mais novo para o mais antigo")
    for x in lista:
        if x not in dias:
            erros.append(f"index.json: o dia {x} não tem arquivo em data/dias/")
    for x in dias:
        if x not in lista:
            erros.append(f"index.json: falta o dia {x}")

ser = carregar(DATA / "series.json")
if ser:
    for s in ser.get("series", []):
        ts = [pt[0] for pt in s.get("pontos", [])]
        if ts != sorted(ts):
            erros.append(f"series.json ({s.get('id')}): pontos fora de ordem de horário")
        for pt in s.get("pontos", []):
            if len(pt) != 3 or not isinstance(pt[2], (int, float)):
                erros.append(f"series.json ({s.get('id')}): ponto inválido {pt}")

if erros:
    print("Problemas encontrados:")
    for e in erros:
        print(" -", e)
    sys.exit(1)
print(f"Tudo certo: {len(dias)} dias, {len(ser.get('series', [])) if ser else 0} séries.")
