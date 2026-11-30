# A view counts small merges once a cell, and the phone line is 250

meta ZONE-SIZE-LIMITS ZL32, J556 (Jake, 2026-11-30: "Raise to 250"). The engine now merges a prop material over the whole
500 m cell until that merge holds 24k vertices, then by 250 m block (engine ZL31). A tile row's `merged` may name each
key's vertices, so the view count matches: a key whose cell total is at most 24k counts once the cell; a bigger key, or
one a row names without vertices, counts once the cell and once a block. The phone view line goes from 150 to 250: the
engine route brought Mossgate's worst phone view from 424 to 237 calls with the same picture, and 150 needed a visible
loss (tree shadows).
