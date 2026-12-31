#!/usr/bin/env python3
"""Where each school sits on the map of likeness (/likeness/). By hand, after any change to ks4_model_v3.csv or ks2_model.csv:

    python scripts/model_likeness.py [S|P]        (needs numpy; not part of the Cloudflare build; a minute or two)

Schools are laid out on a flat map by t-SNE (van der Maaten and Hinton 2008; the push between schools is worked out on a grid with a
fast Fourier transform, after Linderman and others 2019), on the same factors, standard deviations and published weights that choose each
school's 50 similar schools (scripts/build_data.py write_model, scripts/model_ks2.py). Results are not used, nor is where a school is.
Writes data/raw/likeness/S.csv and P.csv (urn, x, y; 0 to 4000) and about.json, which says how faithful the flat map is: the share
of a school's 50 most alike that are among its nearest 50, and its nearest 3% of schools, on the map. The layout is turned so that
free school meals rise from left to right and earlier attainment rises up the page; the directions in between mean nothing.
"""
import csv, json, os, sys
import numpy as np

HERE = os.path.dirname(os.path.abspath(__file__)); sys.path.insert(0, HERE)
from build_alike import pool  # noqa: E402  the schools, their factors and the weighted scale, defined once

OUT = os.path.join(HERE, '..', 'data', 'raw', 'likeness')


def near(A, k, step=1000):
    out = np.zeros((len(A), k), int); q = (A ** 2).sum(1)
    for a in range(0, len(A), step):
        D = q[a:a + step, None] + q[None] - 2 * A[a:a + step] @ A.T
        D[np.arange(len(D)), np.arange(a, a + len(D))] = np.inf
        out[a:a + step] = np.argpartition(D, k, axis=1)[:, :k]
    return out


def tsne(Z, perplexity=50, k=150, iters=1000):
    """Two dimensions that keep near neighbours near. Z: schools by weighted factors."""
    n = len(Z); J = near(Z, k); D = ((Z[:, None] - Z[J]) ** 2).sum(2); D -= D.min(1, keepdims=True); lo, hi, b = np.zeros(n), np.full(n, np.inf), 1 / (D.mean(1) + 1e-12)
    for _ in range(60):          # a width for each school, so that each has the same effective number of neighbours
        P = np.exp(-D * b[:, None]); P /= P.sum(1, keepdims=True); H = -(P * np.log(P + 1e-300)).sum(1); up = H > np.log(perplexity)
        lo, hi = np.where(up, b, lo), np.where(up, hi, b); b = np.where(np.isinf(hi), b * 2, (lo + hi) / 2)
    I = np.repeat(np.arange(n), k); J = J.ravel(); P = P.ravel() / (2 * n); I, J, P = np.r_[I, J], np.r_[J, I], np.r_[P, P]
    U, S, _ = np.linalg.svd(Z - Z.mean(0), full_matrices=False); Y = U[:, :2] * S[:2]; Y = Y / Y[:, 0].std() * 1e-2; Y += np.random.default_rng(7).normal(0, 1e-4, Y.shape)
    V, G = np.zeros_like(Y), np.ones_like(Y); M, rate = 512, max(200., n / 12)
    for t in range(iters):
        ex, mo = (12., .5) if t < 250 else (1., .8)
        d = Y[I] - Y[J]; w = ex * P / (1 + (d ** 2).sum(1)); A = np.c_[np.bincount(I, w * d[:, 0], n), np.bincount(I, w * d[:, 1], n)]
        o = Y.min(0); h = max((Y.max(0) - o).max() / (M - 2), 1e-6); g = (Y - o) / h; c = np.minimum(g.astype(int), M - 2); f = g - c
        cell = [((c[:, 0] + a) * M + c[:, 1] + q, (f[:, 0] if a else 1 - f[:, 0]) * (f[:, 1] if q else 1 - f[:, 1])) for a in (0, 1) for q in (0, 1)]
        m = np.fft.rfft2(sum(np.bincount(i, v, M * M) for i, v in cell).reshape(M, M), (2 * M, 2 * M))
        r = np.fft.fftfreq(2 * M, 1 / (2 * M)) * h; q1 = 1 / (1 + r[:, None] ** 2 + r[None] ** 2); q2 = q1 ** 2
        at = lambda K: (lambda T: sum(T[i] * v for i, v in cell))(np.fft.irfft2(m * np.fft.rfft2(K), (2 * M, 2 * M))[:M, :M].ravel())
        s = at(q1).sum() - n; R = np.c_[at(q2 * r[:, None]), at(q2 * r[None])] / s
        F = 4 * (A - R); G = np.where(np.sign(F) == np.sign(V), np.maximum(G * .8, .01), G + .2); V = mo * V - rate * G * F; Y = Y + V; Y -= Y.mean(0)
    return Y


def main():
    os.makedirs(OUT, exist_ok=True); about = {}
    for ph in sys.argv[1:] or ['S', 'P']:
        F, rows = pool(ph); X = np.array([[r['f'][k] for k in F['keys']] for r in rows], float)
        Z = X / np.array([F['sd'][k] for k in F['keys']]) * np.sqrt([F['w'][k] for k in F['keys']]); Z -= Z.mean(0)
        Y = tsne(Z)
        Y -= Y.mean(0); g = np.linalg.lstsq(Y, X[:, F['keys'].index('dis_pct' if ph == 'S' else 'fsm')] - X[:, F['keys'].index('dis_pct' if ph == 'S' else 'fsm')].mean(), rcond=None)[0]
        g /= np.linalg.norm(g); Y = Y @ np.array([[g[0], -g[1]], [g[1], g[0]]])
        pa = X[:, F['keys'].index('pa_index' if ph == 'S' else 'ks1')]
        if np.corrcoef(Y[:, 1], pa)[0, 1] > 0:
            Y[:, 1] *= -1          # the page counts downwards
        lo, hi = Y.min(0), Y.max(0); Y = np.round((Y - (lo + hi) / 2) / (hi - lo).max() * 4000 + 2000).astype(int)
        A, k3 = near(Z, 50), round(len(rows) * .03); B, C = near(Y.astype(float), 50), near(Y.astype(float), k3)
        about[ph] = {'n': len(rows), 'in50': round(float(np.mean([len(set(a) & set(b)) for a, b in zip(A, B)])) / 50, 3),
                     'in3': round(float(np.mean([len(set(a) & set(b)) for a, b in zip(A, C)])) / 50, 3), 'k3': k3}
        with open(os.path.join(OUT, ph + '.csv'), 'w', newline='') as f:
            csv.writer(f, lineterminator='\n').writerows([('urn', 'x', 'y'), *((r['u'], *y) for r, y in zip(rows, Y.tolist()))])
        print(ph, about[ph])
        json.dump(about[ph], open(os.path.join(OUT, ph + '_about.json'), 'w'))


if __name__ == '__main__':
    main()
