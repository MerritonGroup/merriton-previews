#!/bin/sh
# Shrinks a vertical video for the site and grabs its cover picture. Usage: tools/web_video.sh in.mp4 name cover-seconds
set -e
ffmpeg -v error -y -i "$1" -vf "scale='min(720,iw)':-2" -c:v libx264 -preset slow -crf 27 -pix_fmt yuv420p -c:a aac -b:a 64k -ac 1 -movflags +faststart -map_metadata -1 "assets/video/$2.mp4"
ffmpeg -v error -y -ss "$3" -i "$1" -frames:v 1 -vf scale=540:-2 -q:v 5 "assets/video/$2.jpg"
