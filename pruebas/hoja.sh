#!/bin/sh
# Junta capturas en una tira: hoja.sh salida a b c d
cd "$(dirname "$0")/capturas"; out=$1; shift; in=""; f=""; n=0
for x in "$@"; do in="$in -i $x.png"; f="$f[$n]scale=390:-1[v$n];"; l="$l[v$n]"; n=$((n+1)); done
ffmpeg -y -loglevel error $in -filter_complex "$f${l}hstack=$n" $out.png
