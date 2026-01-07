import re

try:
    from num2words import num2words
except ImportError:
    num2words = None

class TextCleaner:
    @staticmethod
    def add_spaces_between_zh_en(text: str) -> str:
        """
        Add spaces between Chinese characters and English words/numbers to help
        tokenizer and model processing.
        """
        # Chinese character range
        zh_pattern = r'[\u4e00-\u9fa5]'
        # English/Number pattern
        en_pattern = r'[a-zA-Z0-9]'

        # Add space between Chinese and English/Number
        text = re.sub(f'({zh_pattern})({en_pattern})', r'\1 \2', text)
        text = re.sub(f'({en_pattern})({zh_pattern})', r'\1 \2', text)
        return text

    @staticmethod
    def _int_to_chinese_fallback(n: int) -> str:
        """
        Simple fallback for integer conversion up to reasonable size.
        """
        digits = "零一二三四五六七八九"
        units = ["", "十", "百", "千"]
        
        if n == 0: return "零"
        
        s_n = str(n)
        if len(s_n) > 8: # If very large, just read digits to avoid complex logic error
            return "".join(digits[int(d)] for d in s_n)
            
        def convert_section(val):
            if val == 0: return ""
            s = ""
            s_val = str(val)
            length = len(s_val)
            has_zero = False
            for i, d in enumerate(s_val):
                d_int = int(d)
                unit = units[length - i - 1]
                if d_int == 0:
                    if not has_zero and i < length - 1 and s_val[i+1] != '0':
                         s += digits[0]
                         has_zero = True
                else:
                    s += digits[d_int] + unit
                    has_zero = False
                    
            # Fix "一十" -> "十" at start for values 10-19? 
            # Standard: 10 -> "一十", 15 -> "一十五" is formal. 
            # Colloquial: 10 -> "十", 15 -> "十五".
            # num2words does "十", "十五".
            # Let's fix 10-19 range.
            if len(s) >= 2 and s.startswith("一十"):
                s = s[1:]
            return s.strip("零")

        # Split into main units (Wan)
        if n < 10000:
            return convert_section(n) or "零"
            
        low = n % 10000
        high = n // 10000
        
        res = convert_section(high) + "万"
        
        if low > 0:
             low_str = convert_section(low)
             if low < 1000: # Padding zero if needed e.g. 10005 -> 一万零五
                 res += "零"
             res += low_str
             
        return res

    @staticmethod
    def convert_numbers_to_chinese(text: str) -> str:
        """
        Convert numbers to Chinese characters when in Chinese context.
        """
        # If no Chinese characters, skip to avoid messing up English text
        if not re.search(r'[\u4e00-\u9fa5]', text):
            return text

        def replace(match):
            number = match.group()
            start, end = match.span()
            
            # Check context
            # Look at characters before (ignoring spaces)
            pre_context = text[:start].rstrip()
            
            is_english_context = False
            # Check if preceded by English letter or hyphen (e.g. Omega-3, Model-X)
            if pre_context and re.search(r'[a-zA-Z\-]$', pre_context):
                is_english_context = True
                
            if is_english_context:
                return number
            
            if num2words:
                try:
                    # Convert to Chinese using num2words
                    return num2words(number, lang='zh')
                except:
                    pass
            
            # Fallback
            try:
                if '.' in number:
                    parts = number.split('.')
                    integer = int(parts[0])
                    decimal_part = parts[1]
                    digits = "零一二三四五六七八九"
                    zh_dec = "".join(digits[int(d)] for d in decimal_part)
                    return TextCleaner._int_to_chinese_fallback(integer) + "点" + zh_dec
                else:
                    return TextCleaner._int_to_chinese_fallback(int(number))
            except:
                return number

        # Match numbers (int or float)
        return re.sub(r'\d+(?:\.\d+)?', replace, text)

    @staticmethod
    def normalize_punctuation(text: str) -> str:
        """
        Normalize punctuation for better TTS processing.
        """
        # Replace full-width characters with half-width if better for the model
        # But SparkTTS might expect Chinese punctuation. 
        # We will focus on the specific issues like 15:1 ratio.
        
        # 15:1 -> 15比1 is likely what is expected in Chinese context
        # But we need to be careful about time.
        # This is a simple heuristic for the user's ratio case.
        text = re.sub(r'(\d+):(\d+)', r'\1比\2', text)
        
        return text

    @staticmethod
    def clean(text: str) -> str:
        text = TextCleaner.normalize_punctuation(text)
        text = TextCleaner.convert_numbers_to_chinese(text)
        text = TextCleaner.add_spaces_between_zh_en(text)
        # Collapse multiple spaces
        text = re.sub(r'\s+', ' ', text).strip()
        return text
