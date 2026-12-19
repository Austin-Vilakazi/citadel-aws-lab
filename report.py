from app import page, Path, run
Path(__file__).with_name('Citadel.html').write_bytes(page(run()))
