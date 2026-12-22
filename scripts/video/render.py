import subprocess, os, sys, json
from playwright.sync_api import sync_playwright
FPS=30
S=[[0,3.9],[3.9,7.3],[7.3,11.6],[11.6,15.4],[15.4,19.4],[19.4,23.5]]
only=[int(x) for x in sys.argv[1:]] or range(len(S))
os.makedirs("parts",exist_ok=True)
with sync_playwright() as pw:
    br=pw.chromium.launch(); pg=br.new_page(viewport={"width":1920,"height":1080})
    pg.goto("file:///home/claude/scratch/video/index.html"); pg.wait_for_timeout(600)
    for i in only:
        a,b=S[i]; f0,f1=round(a*FPS),round(b*FPS)
        tmp=f"parts/tmp{i}.mp4"; out=f"parts/s{i}.mp4"
        ff=subprocess.Popen(["ffmpeg","-y","-loglevel","error","-f","image2pipe","-framerate",str(FPS),"-c:v","mjpeg","-i","-",
            "-c:v","libx264","-crf","18","-preset","veryfast","-pix_fmt","yuv420p","-r",str(FPS),tmp],stdin=subprocess.PIPE)
        for f in range(f0,f1):
            pg.evaluate(f"render({f/FPS})")
            ff.stdin.write(pg.screenshot(type="jpeg",quality=92))
        ff.stdin.close()
        if ff.wait()==0: os.replace(tmp,out); print("scene",i,"ok",f1-f0,"frames",flush=True)
        else: print("scene",i,"FAILED"); sys.exit(1)
    br.close()
with open("parts/list.txt","w") as fh:
    for i in range(len(S)): fh.write(f"file 's{i}.mp4'\n")
subprocess.run(["ffmpeg","-y","-loglevel","error","-f","concat","-safe","0","-i","parts/list.txt","-c","copy","-movflags","+faststart","winter-launch.tmp.mp4"],check=True)
os.replace("winter-launch.tmp.mp4","winter-launch.mp4")
print("done")
