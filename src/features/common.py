"""Utilitaires partagés de construction de features (anti-fuite stricte).

Règle centrale : toute agrégation rolling est calculée sur des valeurs
**décalées** de ``shift_games`` (défaut 1) puis agrégée sur une fenêtre
``w``. Le modèle ne voit donc jamais le match courant, ni un match futur.
"""

from __future__ import annotations

import numpy as np
import pandas as pd


def as_utc(series: pd.Series) -> pd.Series:
    """Convertit une colonne en datetime UTC (NaT si invalide)."""
    return pd.to_datetime(series, utc=True, errors="coerce")


def rolling_prior(
    df: pd.DataFrame,
    group_col: str,
    value_col: str,
    windows: tuple[int, ...] | list[int],
    shift_games: int = 1,
    min_history_games: int = 3,
) -> dict[int, pd.Series]:
    """Moyenne glissante *antérieure* d'une colonne, par groupe.

    Retourne ``{fenêtre: Série alignée sur l'index d'origine}``. Les ``w``
    premières observations de chaque groupe (après décalage) sont ``NaN``
    tant que l'historique minimal n'est pas atteint.
    """
    if group_col not in df.columns or value_col not in df.columns:
        raise ValueError(f"rolling_prior: colonne absente ({group_col}, {value_col})")
    if shift_games < 1:
        raise ValueError("shift_games doit être >= 1 (interdiction de fuite)")
    values = pd.to_numeric(df[value_col], errors="coerce").astype(float)
    shifted = values.groupby(df[group_col], sort=False).shift(shift_games)
    out: dict[int, pd.Series] = {}
    for w in windows:
        if w < 1:
            raise ValueError("les fenêtres doivent être >= 1")
        rolled = (
            shifted.groupby(df[group_col], sort=False)
            .rolling(int(w), min_periods=min_history_games)
            .mean()
        )
        out[int(w)] = rolled.reset_index(level=0, drop=True)
    return out


def prior_games_count(df: pd.DataFrame, group_col: str) -> pd.Series:
    """Nombre de matchs strictement antérieurs pour chaque ligne du groupe."""
    return df.groupby(group_col, sort=False).cumcount()


def add_rolling_features(
    df: pd.DataFrame,
    group_col: str,
    columns: dict[str, str],
    windows: tuple[int, ...] | list[int],
    shift_games: int = 1,
    min_history_games: int = 3,
    prefix: str = "f",
) -> pd.DataFrame:
    """Ajoute les features rolling ``{prefix}_{col}_w{w}`` à ``df`` (copie).

    ``columns`` mappe ``nom_de_feature -> colonne source`` du DataFrame.
    """
    out = df.copy()
    for name, src in columns.items():
        for w, series in rolling_prior(
            out, group_col, src, windows, shift_games, min_history_games
        ).items():
            out[f"{prefix}_{name}_w{w}"] = series
    return out


def check_features_are_prior_only(
    df: pd.DataFrame,
    group_col: str,
    time_col: str,
    spec: dict[str, tuple[str, int, int]],
    min_history_games: int = 3,
    tolerance: float = 1e-9,
) -> None:
    """Recalcule chaque feature à partir des seules lignes passées et compare.

    ``spec`` associe ``feature_col -> (source_col, fenêtre, shift_games)``.
    Pour chaque ligne, on trie le groupe par date, on retient uniquement les
    lignes **antérieures** (strictement plus vieilles, ou placées avant dans
    l'ordre du DataFrame pour les horodatages identiques), on applique
    ``shift`` puis la moyenne glissante sur ``fenêtre`` — comme pandas, les
    valeurs NaN de la source sont ignorées et ``min_periods`` =
    ``min_history_games`` valeurs valides sont exigées. Lève
    ``AssertionError`` en cas de fuite ou d'écart.
    """
    if df.empty:
        return
    ordered = df.copy()
    ordered[time_col] = as_utc(ordered[time_col])
    ordered = ordered.sort_values([group_col, time_col], kind="mergesort").reset_index(drop=True)

    for feature, (source, window, shift) in spec.items():
        for col in (feature, source):
            if col not in ordered.columns:
                raise KeyError(f"colonne absente du DataFrame : {col}")
        for _, grp in ordered.groupby(group_col, sort=False):
            grp = grp.sort_values(time_col, kind="mergesort")
            src = grp[source].astype(float).to_numpy()
            stored = grp[feature].to_numpy(dtype=float, na_value=np.nan)
            for k in range(len(grp)):
                end = k - shift + 1
                if end <= 0:
                    vals = np.array([], dtype=float)
                else:
                    start = max(0, end - window)
                    vals = src[start:end]
                valid = vals[~np.isnan(vals)]
                if len(valid) < min_history_games:
                    if not np.isnan(stored[k]):
                        raise AssertionError(
                            f"{feature} devrait être NaN (historique insuffisant) "
                            f"groupe={grp[group_col].iloc[0]} ligne={k}"
                        )
                    continue
                expected = float(valid.mean())
                if np.isnan(stored[k]):
                    raise AssertionError(
                        f"{feature} NaN alors que l'historique suffit "
                        f"groupe={grp[group_col].iloc[0]} ligne={k}"
                    )
                if abs(float(stored[k]) - expected) > tolerance:
                    raise AssertionError(
                        f"Fuite temporelle sur {feature} "
                        f"groupe={grp[group_col].iloc[0]} ligne={k} : "
                        f"stocké={stored[k]:.6f} attendu={expected:.6f}"
                    )
    return None

