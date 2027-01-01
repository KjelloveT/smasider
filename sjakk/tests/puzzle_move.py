# SPDX-License-Identifier: GPL-3.0-only
"""Read the actual visible hint and play the move on the board."""
import re


def follow_suggestion(page):
    text = page.locator('#move-status').inner_text()
    assert 'Prøv sjølv' in text, text
    squares = re.findall(r'\b[a-h][1-8]\b', text)
    if 'rokade' in text:
        rank = '1' if 'Kvit' in page.locator('#task-text').inner_text() else '8'
        squares = ['e'+rank, ('c' if 'Lang' in text else 'g')+rank]
    assert len(squares) == 2, text
    for sq in squares:
        page.locator('#board [data-square='+sq+']').click()
    if 'blir ' in text:
        piece = text.split('blir ')[1].split('.')[0]
        page.get_by_role('dialog').get_by_text(piece, exact=True).click()
