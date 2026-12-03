#!/bin/sh
# Run before each push: adds ?v=<time> to CSS/JS links and imports so phones load the new files.
V=$(date +%Y%m%d%H%M)
sed -i -E "s#(css/(tokens|app)\.css|js/main\.js)(\?v=[0-9]+)?\"#\1?v=$V\"#g" index.html
sed -i -E "s#(from '\./[a-z]+\.js)(\?v=[0-9]+)?'#\1?v=$V'#g" js/*.js
echo "version $V"
