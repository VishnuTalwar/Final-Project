import json
import os
import traceback
from datetime import datetime

import flask
import numpy as np
import pandas as pd

app = flask.Flask(__name__)

# Create static folders if they don't exist
os.makedirs('static/css', exist_ok=True)
os.makedirs('static/js', exist_ok=True)

# Global variables
MAP_DATA = None
LAST_ERROR = None
DEBUG_INFO = {}

# Category colors (from your files)
CATEGORY_COLORS = {
    "BB": "#e63946", "DEA": "#e9ef29", "DMS": "#f1faee",
    "GW/B": "#6a0dad", "GW/P": "#ff5722", "HB": "#3f51b5",
    "INF": "#e9c46a", "INS": "#7fb069", "MS": "#2ecc71",
    "PRD": "#6d597a", "TWN": "#b5838d", "UFH": "#4a4e69",
    "WGA": "#457b9d", "WW": "#22223b"
}

# Dashboard application URL
DASHBOARD_APP_URL = "http://127.0.0.1:8050"


def debug_excel_file(file_path):
    """Debug function to analyze Excel file structure"""
    global DEBUG_INFO
    DEBUG_INFO = {}

    try:
        print(f"\n🔍 DEBUGGING EXCEL FILE: {file_path}")

        # Read Excel file
        df = pd.read_excel(file_path, engine='openpyxl')
        print(f"✅ File read successfully. Shape: {df.shape}")

        # Store debug info (convert to basic Python types)
        DEBUG_INFO['file_shape'] = list(df.shape)
        DEBUG_INFO['columns'] = list(df.columns)

        # Convert first few rows to safe format
        first_rows = df.head(3)
        DEBUG_INFO['first_few_rows'] = []
        for _, row in first_rows.iterrows():
            row_dict = {}
            for col in row.index:
                value = row[col]
                if pd.isna(value):
                    row_dict[col] = None
                else:
                    row_dict[col] = str(value)
            DEBUG_INFO['first_few_rows'].append(row_dict)

        print(f"📋 Available columns ({len(df.columns)}):")
        for i, col in enumerate(df.columns, 1):
            print(f"   {i:2d}. '{col}'")

        # Check required columns
        required_columns = ["Gebiet", "Bereich", "Messstelle", "Zapfstelle", "Parameter", "Proben\nGesamt",
                            "Aktuell\nGesamt"]
        missing_columns = [col for col in required_columns if col not in df.columns]

        DEBUG_INFO['required_columns'] = required_columns
        DEBUG_INFO['missing_columns'] = missing_columns

        if missing_columns:
            print(f"❌ Missing required columns: {missing_columns}")
            return None, f"Missing required columns: {missing_columns}"
        else:
            print(f"✅ All required columns found!")

        # Check Gebiet column for coordinates
        print(f"\n🗺️ Analyzing 'Gebiet' column for coordinates:")
        gebiet_samples = df['Gebiet'].dropna().head(5)
        DEBUG_INFO['gebiet_samples'] = [str(val) for val in gebiet_samples]

        for i, value in enumerate(gebiet_samples, 1):
            print(f"   {i}. '{value}' (type: {type(value)})")
            if ',' in str(value):
                try:
                    coords_str = str(value).replace(' ', '').replace('\n', '').replace('\r', '')
                    lat, lon = map(float, coords_str.split(','))
                    print(f"      → Parsed as coordinates: {lat}, {lon}")
                except Exception as e:
                    print(f"      → Failed to parse as coordinates: {e}")

        # Check for data after cleaning
        df_clean = df.dropna(subset=["Gebiet", "Messstelle"])
        print(f"\n📊 After removing rows with missing Gebiet/Messstelle: {len(df_clean)} rows")
        DEBUG_INFO['rows_after_cleaning'] = len(df_clean)

        # Try to parse some coordinates
        valid_coords = 0
        for _, row in df_clean.head(10).iterrows():
            try:
                gebiet = str(row['Gebiet']).replace(' ', '').replace('\n', '').replace('\r', '')
                if ',' in gebiet:
                    lat, lon = map(float, gebiet.split(','))
                    if -90 <= lat <= 90 and -180 <= lon <= 180:
                        valid_coords += 1
            except:
                pass

        print(f"✅ Found {valid_coords} valid coordinates in first 10 rows")
        DEBUG_INFO['valid_coordinates_sample'] = valid_coords

        return df, None

    except Exception as e:
        error_msg = f"Error reading Excel file: {str(e)}"
        print(f"❌ {error_msg}")
        DEBUG_INFO['error'] = error_msg
        DEBUG_INFO['traceback'] = traceback.format_exc()
        return None, error_msg


def parse_excel_data_for_map(file_path):
    """Parse uploaded Excel file for map functionality with detailed debugging"""
    global DEBUG_INFO, LAST_ERROR

    try:
        # First, debug the file
        df, error = debug_excel_file(file_path)
        if error:
            LAST_ERROR = error
            return None, error

        print(f"\n🔄 PROCESSING DATA FOR MAP...")

        # Clean data (based on your working files)
        df_clean = df.dropna(subset=["Gebiet", "Messstelle"])
        df_clean = df_clean.copy()
        df_clean["Zapfstelle"] = df_clean["Zapfstelle"].fillna("Not Specified")

        print(f"📊 Processing {len(df_clean)} rows after cleaning")

        # Group by coordinates and messstelle (based on your working files)
        grouped = df_clean.groupby(["Gebiet", "Messstelle"])
        processed_data = []
        skipped_count = 0
        coordinate_clusters = {}  # Track items at same coordinates

        print(f"🔍 Processing {len(grouped)} groups...")

        for i, ((gebiet, messstelle), group) in enumerate(grouped):
            try:
                # Parse coordinates (exact logic from your files)
                koordinaten_str = str(gebiet).replace(' ', '').replace('\n', '').replace('\r', '')

                if ',' not in koordinaten_str:
                    print(f"   ⚠️  Group {i + 1}: No comma in coordinates '{koordinaten_str}'")
                    skipped_count += 1
                    continue

                try:
                    lat, lon = map(float, koordinaten_str.split(','))
                except ValueError:
                    print(f"   ⚠️  Group {i + 1}: Cannot parse coordinates '{koordinaten_str}'")
                    skipped_count += 1
                    continue

                # Validate coordinates
                if not (-90 <= lat <= 90 and -180 <= lon <= 180):
                    print(f"   ⚠️  Group {i + 1}: Invalid coordinates {lat}, {lon}")
                    skipped_count += 1
                    continue

                coord_key = f"{lat},{lon}"

                # Get zapfstelle (from your files)
                zapfstelle = group["Zapfstelle"].iloc[0] if not group["Zapfstelle"].isna().all() else "Not Specified"

                # Check completion (exact logic from your files)
                vollständig = all(
                    row.get("Aktuell\nGesamt", 0) >= row.get("Proben\nGesamt", 0)
                    for _, row in group.iterrows()
                )

                # Calculate totals (exact logic from your files)
                total_proben = sum(row.get("Proben\nGesamt", 0) for _, row in group.iterrows() if
                                   pd.notna(row.get("Proben\nGesamt", 0)))
                total_aktuell = sum(row.get("Aktuell\nGesamt", 0) for _, row in group.iterrows() if
                                    pd.notna(row.get("Aktuell\nGesamt", 0)))

                # Safe string conversion (from your files)
                def safe_str_convert(value, default="Unknown"):
                    if pd.isna(value) or value is None:
                        return default
                    return str(value).strip()

                kunde = safe_str_convert(group["Kunde"].iloc[0] if "Kunde" in group.columns else None)
                parameter = safe_str_convert(group["Parameter"].iloc[0] if "Parameter" in group.columns else None)
                häufigkeit = safe_str_convert(group["Häufigkeit"].iloc[0] if "Häufigkeit" in group.columns else None)
                pn_type = safe_str_convert(group["PN (I/E)"].iloc[0] if "PN (I/E)" in group.columns else None)

                # Get sample details with full parameter info (from your files)
                parameter_details = []
                for _, row in group.iterrows():
                    zap = safe_str_convert(row.get('Zapfstelle', ''))
                    param = safe_str_convert(row.get('Parameter', ''))
                    category = safe_str_convert(row.get('Bereich', ''))
                    frequency = safe_str_convert(row.get('Häufigkeit', ''))
                    pn_type_detail = safe_str_convert(row.get('PN (I/E)', ''))
                    aktuell = row.get('Aktuell\nGesamt', 0) if pd.notna(row.get('Aktuell\nGesamt', 0)) else 0
                    proben = row.get('Proben\nGesamt', 0) if pd.notna(row.get('Proben\nGesamt', 0)) else 0

                    if param != "Unknown":
                        parameter_details.append({
                            'parameter': param,
                            'category': category,
                            'frequency': frequency,
                            'type': 'Internal' if pn_type_detail == 'I' else 'External' if pn_type_detail == 'E' else pn_type_detail,
                            'zapfstelle': zap,
                            'current': aktuell,
                            'total': proben
                        })

                # Create item data (exact structure from your files)
                item_data = {
                    'lat': lat,
                    'lon': lon,
                    'messstelle': safe_str_convert(messstelle),
                    'zapfstelle': safe_str_convert(zapfstelle),
                    'bereich': safe_str_convert(group["Bereich"].iloc[0]),
                    'kunde': kunde,
                    'parameter': parameter,
                    'häufigkeit': häufigkeit,
                    'pn_type': pn_type,
                    'vollständig': vollständig,
                    'total_samples': total_proben,
                    'completed_samples': total_aktuell,
                    'completion_rate': (total_aktuell / total_proben * 100) if total_proben > 0 else 0,
                    'parameter_details': parameter_details,  # Add this new field
                    'details': parameter_details[:5]
                }

                # Handle coordinate clustering (from your original code)
                if coord_key not in coordinate_clusters:
                    coordinate_clusters[coord_key] = []
                coordinate_clusters[coord_key].append(item_data)

                processed_data.append(item_data)

                if i < 3:  # Show details for first 3 groups
                    print(f"   ✅ Group {i + 1}: {messstelle} at {lat}, {lon} ({len(parameter_details)} details)")

            except Exception as e:
                print(f"   ❌ Group {i + 1}: Error - {str(e)}")
                skipped_count += 1
                continue

        # Mark clustered items (from your original code)
        for coord_key, items in coordinate_clusters.items():
            if len(items) > 1:
                for i, item in enumerate(items):
                    item['is_clustered'] = True
                    item['cluster_size'] = len(items)
                    item['cluster_index'] = i
                    # Slightly offset coordinates to make markers visible
                    offset = 0.0001 * i  # Small offset
                    item['lat'] += offset
                    item['lon'] += offset
            else:
                items[0]['is_clustered'] = False
                items[0]['cluster_size'] = 1
                items[0]['cluster_index'] = 0

        print(f"\n📊 PROCESSING COMPLETE:")
        print(f"   ✅ Successfully processed: {len(processed_data)} points")
        print(f"   ⚠️  Skipped: {skipped_count} groups")

        DEBUG_INFO['processed_points'] = len(processed_data)
        DEBUG_INFO['skipped_points'] = skipped_count

        if len(processed_data) == 0:
            error_msg = f"No valid map points found. Skipped {skipped_count} groups due to invalid coordinates."
            LAST_ERROR = error_msg
            return None, error_msg

        LAST_ERROR = None
        return processed_data, None

    except Exception as e:
        error_msg = f"Error processing file for map: {str(e)}"
        LAST_ERROR = error_msg
        DEBUG_INFO['processing_error'] = error_msg
        DEBUG_INFO['processing_traceback'] = traceback.format_exc()
        print(f"❌ PROCESSING ERROR: {error_msg}")
        print(f"📋 Full traceback:\n{traceback.format_exc()}")
        return None, error_msg


@app.route('/')
def map_view():
    """Main map page with file upload and debug info"""
    global MAP_DATA, DEBUG_INFO, LAST_ERROR

    # Prepare data for JavaScript (same as your files)
    if MAP_DATA:
        markers_data = []
        for item in MAP_DATA:
            markers_data.append({
                'coordinates': [item['lat'], item['lon']],
                'category': item['bereich'],
                'label': item['messstelle'],
                'complete': item['vollständig'],
                'kunde': item['kunde'],
                'parameter': item['parameter'],
                'häufigkeit': item['häufigkeit'],
                'pn_type': item['pn_type'],
                'completion_rate': item['completion_rate'],
                'total_samples': item['total_samples'],
                'completed_samples': item['completed_samples'],
                'details': item['details'],
                'is_clustered': item.get('is_clustered', False),
                'cluster_size': item.get('cluster_size', 1),
                'cluster_index': item.get('cluster_index', 0)
            })
    else:
        markers_data = []

    # Use Flask's render_template to load from file
    try:
        return flask.render_template('map.html',
                                   markers_data=json.dumps(markers_data),
                                   category_colors=json.dumps(CATEGORY_COLORS),
                                   dashboard_url=DASHBOARD_APP_URL,
                                   has_data=len(markers_data) > 0,
                                   data_count=len(markers_data),
                                   debug_info=DEBUG_INFO,
                                   last_error=LAST_ERROR,
                                   timestamp=datetime.now().strftime("%Y-%m-%d %H:%M:%S"))
    except Exception as e:
        # Fallback to inline template if file doesn't exist
        print(f"⚠️ Template file not found, using inline template: {e}")
        return f"""
        <!DOCTYPE html>
        <html>
        <head>
            <title>Map - Template Error</title>
        </head>
        <body>
            <h1>Template Error</h1>
            <p>The template file 'templates/map.html' was not found.</p>
            <p>Please create the templates directory and move the HTML template there.</p>
            <p>Error: {e}</p>
        </body>
        </html>
        """


@app.route('/upload', methods=['POST'])
def upload_file():
    """Handle file upload with detailed debugging"""
    global MAP_DATA, LAST_ERROR

    try:
        print(f"\n🔄 UPLOAD REQUEST RECEIVED")

        if 'file' not in flask.request.files:
            return flask.jsonify({'success': False, 'error': 'No file provided'}), 400

        file = flask.request.files['file']
        if file.filename == '':
            return flask.jsonify({'success': False, 'error': 'No file selected'}), 400

        print(f"📁 File: {file.filename}")

        if file and file.filename.lower().endswith(('.xlsx', '.xls')):
            # Save file temporarily
            temp_path = f"temp_{file.filename}"
            file.save(temp_path)
            print(f"💾 File saved to: {temp_path}")

            # Process the file
            MAP_DATA, error = parse_excel_data_for_map(temp_path)

            # Clean up temp file
            try:
                os.remove(temp_path)
                print(f"🗑️  Temp file removed")
            except:
                pass

            if error:
                return flask.jsonify({
                    'success': False,
                    'error': error,
                    'debug_info': DEBUG_INFO
                }), 400

            return flask.jsonify({
                'success': True,
                'message': f'Successfully loaded {len(MAP_DATA)} map points',
                'debug_info': {
                    'points_loaded': len(MAP_DATA),
                    'processing_details': DEBUG_INFO
                },
                'redirect': '/'
            })
        else:
            return flask.jsonify({'success': False, 'error': 'Please upload an Excel file (.xlsx or .xls)'}), 400

    except Exception as e:
        error_msg = f"Upload error: {str(e)}"
        print(f"❌ {error_msg}")
        print(f"📋 Traceback:\n{traceback.format_exc()}")
        return flask.jsonify({
            'success': False,
            'error': error_msg,
            'traceback': traceback.format_exc()
        }), 500


def clean_for_json(obj):
    """Clean data for JSON serialization - FIXED for pandas compatibility"""
    if isinstance(obj, dict):
        return {k: clean_for_json(v) for k, v in obj.items()}
    elif isinstance(obj, list):
        return [clean_for_json(item) for item in obj]
    elif pd.isna(obj):
        return None
    elif isinstance(obj, pd.Timestamp):
        return str(obj)
    elif isinstance(obj, (np.integer, int)):
        return int(obj)
    elif isinstance(obj, (np.floating, float)):
        return float(obj)
    elif hasattr(obj, 'item'):  # numpy scalar
        try:
            return obj.item()
        except:
            return str(obj)
    else:
        return obj


@app.route('/debug')
def debug_info():
    """Debug endpoint to show detailed information"""
    global MAP_DATA, DEBUG_INFO, LAST_ERROR

    try:
        debug_data = {
            'map_data_count': len(MAP_DATA) if MAP_DATA else 0,
            'debug_info': clean_for_json(DEBUG_INFO),
            'last_error': LAST_ERROR,
            'sample_data': clean_for_json(MAP_DATA[:3] if MAP_DATA else [])
        }

        return flask.jsonify(debug_data)
    except Exception as e:
        return flask.jsonify({
            'error': f"Debug endpoint error: {str(e)}",
            'traceback': traceback.format_exc()
        }), 500


if __name__ == '__main__':
    print("=" * 60)
    print("🗺️ STARTING OPTIMIZED MAP APPLICATION")
    print("=" * 60)
    print(f"Map URL: http://127.0.0.1:5002")
    print(f"Debug endpoint: http://127.0.0.1:5002/debug")
    print(f"Dashboard URL: {DASHBOARD_APP_URL}")
    print("=" * 60)
    app.run(debug=True, host='127.0.0.1', port=5002)