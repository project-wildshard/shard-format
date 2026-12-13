# A posed brain body names no actor (titan-11)

The Titan's `storm-titan` encounter is the first brain row whose body is
posed: his cloud is no creature and stands from no spawn, so the
"declared encounter actor" rule refused the row (the King passes as a
runtime boss spawn). A brain whose `body.kind` is `posed` now needs
neither; a creature-bodied brain still names a declared actor or a boss
spawn. Failing-first test.
