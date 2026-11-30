FROM nginx:stable-alpine
COPY frontend/nginx.conf /etc/nginx/conf.d/default.conf
COPY frontend/*.html frontend/*.css frontend/*.js /usr/share/nginx/html/
COPY data/images /usr/share/nginx/html/images
EXPOSE 80
